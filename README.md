```mermaid
erDiagram
    REGION ||--o{ COUNTRY : groups
    COUNTRY ||--o{ SITE : locates
    MANUFACTURER ||--o{ RANKING : builds
    SEGMENT ||--o{ RANKING : classifies
    TOP500_LIST ||--o{ RANKING : publishes
    SITE ||--o{ RANKING : hosts
    COMPUTER ||--o{ RANKING : appears_in

    REGION {
        int region_id PK
        string region_name UK
        string continent
    }

    COUNTRY {
        int country_id PK
        string country_name UK
        int region_id FK
    }

    SITE {
        int site_id PK
        string site_name
        int country_id FK
        string external_site_id
    }

    MANUFACTURER {
        int manufacturer_id PK
        string manufacturer_name UK
    }

    SEGMENT {
        int segment_id PK
        string segment_label UK
    }

    TOP500_LIST {
        int list_id PK
        int list_number UK
        int year
        int month
    }

    COMPUTER {
        int computer_id PK
        string external_system_id
        string computer_name
        int year_appear
    }

    RANKING {
        int list_id PK, FK
        int computer_id PK, FK
        int rank
        int site_id FK
        int manufacturer_id FK
        int segment_id FK
        float rmax_tflops
        float rpeak_tflops
        bigint total_cores
    }
```

## Database Schema (3NF)

```sql
-- Enable foreign key constraints to enforce referential integrity
PRAGMA foreign_keys = ON;

-- Staging table: stores raw unnormalized records imported from data.tsv
CREATE TABLE IF NOT EXISTS staging_top500 (
    list_num INTEGER,
    year INTEGER,
    month INTEGER,
    rank INTEGER,
    system_id TEXT,
    manufacturer TEXT,
    computer TEXT,
    rmax_tflops REAL,
    rpeak_tflops REAL,
    country TEXT,
    year_appear INTEGER,
    total_cores INTEGER,
    segment TEXT,
    site_id TEXT,
    site TEXT,
    region TEXT,
    continent TEXT
);

-- Region dimension: stores distinct regions and their continents
CREATE TABLE IF NOT EXISTS region (
    region_id INTEGER PRIMARY KEY AUTOINCREMENT,
    region_name TEXT NOT NULL UNIQUE,
    continent TEXT NOT NULL
);

-- Country dimension: stores countries linked to their parent region
CREATE TABLE IF NOT EXISTS country (
    country_id INTEGER PRIMARY KEY AUTOINCREMENT,
    country_name TEXT NOT NULL UNIQUE,
    region_id INTEGER NOT NULL,
    FOREIGN KEY (region_id) REFERENCES region(region_id)
);

-- Site dimension: stores deployment sites linked to their country
CREATE TABLE IF NOT EXISTS site (
    site_id INTEGER PRIMARY KEY AUTOINCREMENT,
    site_name TEXT NOT NULL,
    country_id INTEGER NOT NULL,
    external_site_id TEXT,
    UNIQUE(site_name, country_id),
    FOREIGN KEY (country_id) REFERENCES country(country_id)
);

-- Manufacturer dimension: stores distinct supercomputer vendors
CREATE TABLE IF NOT EXISTS manufacturer (
    manufacturer_id INTEGER PRIMARY KEY AUTOINCREMENT,
    manufacturer_name TEXT NOT NULL UNIQUE
);

-- Segment dimension: stores distinct application segments
CREATE TABLE IF NOT EXISTS segment (
    segment_id INTEGER PRIMARY KEY AUTOINCREMENT,
    segment_label TEXT NOT NULL UNIQUE
);

-- List dimension: stores TOP500 edition numbers and release year/month
CREATE TABLE IF NOT EXISTS top500_list (
    list_id INTEGER PRIMARY KEY AUTOINCREMENT,
    list_number INTEGER NOT NULL UNIQUE,
    year INTEGER NOT NULL,
    month INTEGER NOT NULL
);

-- Computer dimension: stores system metadata and first appearance year
CREATE TABLE IF NOT EXISTS computer (
    computer_id INTEGER PRIMARY KEY AUTOINCREMENT,
    external_system_id TEXT NOT NULL,
    computer_name TEXT NOT NULL,
    year_appear INTEGER,
    UNIQUE(external_system_id, computer_name, year_appear)
);

-- Ranking fact table: links dimension keys with rank and performance metrics
CREATE TABLE IF NOT EXISTS ranking (
    list_id INTEGER NOT NULL,
    computer_id INTEGER NOT NULL,
    rank INTEGER NOT NULL,
    site_id INTEGER NOT NULL,
    manufacturer_id INTEGER NOT NULL,
    segment_id INTEGER NOT NULL,
    rmax_tflops REAL,
    rpeak_tflops REAL,
    total_cores INTEGER,
    PRIMARY KEY (list_id, computer_id),
    FOREIGN KEY (list_id) REFERENCES top500_list(list_id),
    FOREIGN KEY (computer_id) REFERENCES computer(computer_id),
    FOREIGN KEY (site_id) REFERENCES site(site_id),
    FOREIGN KEY (manufacturer_id) REFERENCES manufacturer(manufacturer_id),
    FOREIGN KEY (segment_id) REFERENCES segment(segment_id)
);
```

## ETL SQL

```sql
-- 1. Extract distinct regions and continents from staging into region
INSERT OR IGNORE INTO region (region_name, continent)
SELECT DISTINCT TRIM(region), TRIM(continent)
FROM staging_top500
WHERE region IS NOT NULL AND TRIM(region) <> '';

-- 2. Extract countries and map region_id into country
INSERT OR IGNORE INTO country (country_name, region_id)
SELECT DISTINCT TRIM(s.country), r.region_id
FROM staging_top500 s
JOIN region r ON r.region_name = TRIM(s.region)
WHERE s.country IS NOT NULL AND TRIM(s.country) <> '';

-- 3. Extract sites and map country_id into site
INSERT OR IGNORE INTO site (site_name, country_id, external_site_id)
SELECT DISTINCT TRIM(s.site), c.country_id, TRIM(s.site_id)
FROM staging_top500 s
JOIN country c ON c.country_name = TRIM(s.country)
WHERE s.site IS NOT NULL AND TRIM(s.site) <> '';

-- 4. Populate manufacturer, segment, and top500_list dimensions
INSERT OR IGNORE INTO manufacturer (manufacturer_name)
SELECT DISTINCT TRIM(manufacturer)
FROM staging_top500
WHERE manufacturer IS NOT NULL AND TRIM(manufacturer) <> '';

INSERT OR IGNORE INTO segment (segment_label)
SELECT DISTINCT TRIM(segment)
FROM staging_top500
WHERE segment IS NOT NULL AND TRIM(segment) <> '';

INSERT OR IGNORE INTO top500_list (list_number, year, month)
SELECT DISTINCT list_num, year, month
FROM staging_top500
WHERE list_num IS NOT NULL;

-- 5. Extract distinct computer records into computer
INSERT OR IGNORE INTO computer (external_system_id, computer_name, year_appear)
SELECT DISTINCT TRIM(system_id), TRIM(computer), year_appear
FROM staging_top500
WHERE system_id IS NOT NULL AND TRIM(computer) <> '';

-- 6. Join dimension IDs and load ranking fact records
INSERT OR REPLACE INTO ranking (
    list_id, computer_id, rank, site_id, manufacturer_id, segment_id,
    rmax_tflops, rpeak_tflops, total_cores
)
SELECT
    l.list_id,
    comp.computer_id,
    s.rank,
    si.site_id,
    m.manufacturer_id,
    seg.segment_id,
    s.rmax_tflops,
    s.rpeak_tflops,
    s.total_cores
FROM staging_top500 s
JOIN top500_list l ON l.list_number = s.list_num
JOIN computer comp
  ON comp.external_system_id = TRIM(s.system_id)
 AND comp.computer_name = TRIM(s.computer)
 AND comp.year_appear IS s.year_appear
JOIN country c ON c.country_name = TRIM(s.country)
JOIN site si ON si.site_name = TRIM(s.site) AND si.country_id = c.country_id
JOIN manufacturer m ON m.manufacturer_name = TRIM(s.manufacturer)
JOIN segment seg ON seg.segment_label = TRIM(s.segment);
```