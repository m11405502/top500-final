const fs = require('fs');
const path = require('path');
const express = require('express');
const Database = require('better-sqlite3');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_PATH = process.env.DATA_PATH || path.join(__dirname, '../data/data.tsv');
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'top500.db');

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: false }));

const db = new Database(DB_PATH);

function initDatabase() {
  const schemaSql = fs.readFileSync(path.join(__dirname, 'sql/schema.sql'), 'utf8');
  const etlSql = fs.readFileSync(path.join(__dirname, 'sql/etl.sql'), 'utf8');
  db.exec(schemaSql);

  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM ranking').get();
  if (countRow.cnt === 0 && fs.existsSync(DATA_PATH)) {
    const raw = fs.readFileSync(DATA_PATH, 'utf8').trim().split(/\r?\n/);
    const rows = raw.slice(1);

    const insertStaging = db.prepare(`
      INSERT INTO staging_top500 (
        list_num, year, month, rank, system_id, manufacturer, computer,
        rmax_tflops, rpeak_tflops, country, year_appear, total_cores,
        segment, site_id, site, region, continent
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const loadAll = db.transaction((lines) => {
      for (const line of lines) {
        const cols = line.split('\t');
        if (cols.length < 17) continue;
        insertStaging.run(
          Number(cols[0]),
          Number(cols[1]),
          Number(cols[2]),
          Number(cols[3]),
          cols[4],
          cols[5],
          cols[6],
          Number(cols[7]),
          Number(cols[8]),
          cols[9],
          Number(cols[10]),
          Number(cols[11]),
          cols[12],
          cols[13],
          cols[14],
          cols[15],
          cols[16]
        );
      }
    });

    loadAll(rows);
    db.exec(etlSql);
  }
}

function renderTable(headers, rows) {
  if (!rows.length) return '<p>No matching records.</p>';
  const ths = headers.map(h => `<th>${h}</th>`).join('');
  const trs = rows
    .map(r => `<tr>${r.map(v => `<td>${v ?? ''}</td>`).join('')}</tr>`)
    .join('');
  return `<table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;
}

initDatabase();

app.get('/api/meta', (req, res) => {
  const lists = db.prepare('SELECT list_id, list_number, year, month FROM top500_list ORDER BY list_number DESC').all();
  const countries = db.prepare('SELECT country_id, country_name FROM country ORDER BY country_name ASC').all();
  const computers = db.prepare('SELECT computer_id, external_system_id, computer_name FROM computer ORDER BY computer_name ASC LIMIT 500').all();
  res.json({ lists, countries, computers });
});

app.get('/api/avg-rmax', (req, res) => {
  const rows = db.prepare(`
    SELECT l.list_number, l.year, l.month, s.segment_label, ROUND(AVG(r.rmax_tflops), 2) AS avg_rmax
    FROM ranking r
    JOIN top500_list l ON l.list_id = r.list_id
    JOIN segment s ON s.segment_id = r.segment_id
    GROUP BY l.list_id, s.segment_id
    ORDER BY l.list_number DESC, avg_rmax DESC
    LIMIT 200
  `).all();
  res.send(renderTable(
    ['List', 'Year', 'Month', 'Segment', 'Avg Rmax (TFlop/s)'],
    rows.map(x => [x.list_number, x.year, x.month, x.segment_label, x.avg_rmax])
  ));
});

app.get('/api/segment-counts', (req, res) => {
  const listId = Number(req.query.list_id);
  const rows = db.prepare(`
    SELECT s.segment_label, COUNT(*) AS total
    FROM ranking r
    JOIN segment s ON s.segment_id = r.segment_id
    WHERE r.list_id = ?
    GROUP BY s.segment_id
    ORDER BY total DESC, s.segment_label ASC
  `).all(listId);
  res.send(renderTable(['Segment', 'Count'], rows.map(x => [x.segment_label, x.total])));
});

app.get('/api/computer-history', (req, res) => {
  const computerId = Number(req.query.computer_id);
  const rows = db.prepare(`
    SELECT l.year, l.month, l.list_number, r.rank, r.rmax_tflops, r.total_cores
    FROM ranking r
    JOIN top500_list l ON l.list_id = r.list_id
    WHERE r.computer_id = ?
    ORDER BY l.year ASC, l.month ASC, l.list_number ASC
  `).all(computerId);
  res.send(renderTable(
    ['Year', 'Month', 'List', 'Rank', 'Rmax', 'Total Cores'],
    rows.map(x => [x.year, x.month, x.list_number, x.rank, x.rmax_tflops, x.total_cores])
  ));
});

app.get('/api/country-sites', (req, res) => {
  const countryId = Number(req.query.country_id);
  const listId = Number(req.query.list_id);
  const rows = db.prepare(`
    SELECT si.site_name, COUNT(*) AS total
    FROM ranking r
    JOIN site si ON si.site_id = r.site_id
    WHERE si.country_id = ? AND r.list_id = ?
    GROUP BY si.site_id
    ORDER BY total DESC, si.site_name ASC
  `).all(countryId, listId);
  res.send(renderTable(['Site', 'Count'], rows.map(x => [x.site_name, x.total])));
});

app.get('/api/rank-range', (req, res) => {
  const listId = Number(req.query.list_id);
  const minRank = Number(req.query.min_rank || 1);
  const maxRank = Number(req.query.max_rank || 10);
  const rows = db.prepare(`
    SELECT r.rank, c.computer_name, si.site_name, co.country_name, r.rmax_tflops
    FROM ranking r
    JOIN computer c ON c.computer_id = r.computer_id
    JOIN site si ON si.site_id = r.site_id
    JOIN country co ON co.country_id = si.country_id
    WHERE r.list_id = ? AND r.rank BETWEEN ? AND ?
    ORDER BY r.rank ASC
  `).all(listId, minRank, maxRank);
  res.send(renderTable(
    ['Rank', 'Computer', 'Site', 'Country', 'Rmax'],
    rows.map(x => [x.rank, x.computer_name, x.site_name, x.country_name, x.rmax_tflops])
  ));
});

app.get('/api/top-manufacturers', (req, res) => {
  const listId = Number(req.query.list_id);
  const rows = db.prepare(`
    SELECT m.manufacturer_name, COUNT(*) AS systems, ROUND(SUM(r.rmax_tflops), 2) AS total_rmax
    FROM ranking r
    JOIN manufacturer m ON m.manufacturer_id = r.manufacturer_id
    WHERE r.list_id = ?
    GROUP BY m.manufacturer_id
    ORDER BY systems DESC, total_rmax DESC
    LIMIT 10
  `).all(listId);
  res.send(renderTable(
    ['Manufacturer', 'Systems', 'Total Rmax'],
    rows.map(x => [x.manufacturer_name, x.systems, x.total_rmax])
  ));
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});