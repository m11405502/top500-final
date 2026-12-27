INSERT OR IGNORE INTO region (region_name, continent)
SELECT DISTINCT TRIM(region), TRIM(continent)
FROM staging_top500
WHERE region IS NOT NULL AND TRIM(region) <> '';

INSERT OR IGNORE INTO country (country_name, region_id)
SELECT DISTINCT TRIM(s.country), r.region_id
FROM staging_top500 s
JOIN region r ON r.region_name = TRIM(s.region)
WHERE s.country IS NOT NULL AND TRIM(s.country) <> '';

INSERT OR IGNORE INTO site (site_name, country_id, external_site_id)
SELECT DISTINCT TRIM(s.site), c.country_id, TRIM(s.site_id)
FROM staging_top500 s
JOIN country c ON c.country_name = TRIM(s.country)
WHERE s.site IS NOT NULL AND TRIM(s.site) <> '';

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

INSERT OR IGNORE INTO computer (external_system_id, computer_name, year_appear)
SELECT DISTINCT TRIM(system_id), TRIM(computer), year_appear
FROM staging_top500
WHERE system_id IS NOT NULL AND TRIM(computer) <> '';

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