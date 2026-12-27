PRAGMA foreign_keys = ON;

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

CREATE TABLE IF NOT EXISTS region (
    region_id INTEGER PRIMARY KEY AUTOINCREMENT,
    region_name TEXT NOT NULL UNIQUE,
    continent TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS country (
    country_id INTEGER PRIMARY KEY AUTOINCREMENT,
    country_name TEXT NOT NULL UNIQUE,
    region_id INTEGER NOT NULL,
    FOREIGN KEY (region_id) REFERENCES region(region_id)
);

CREATE TABLE IF NOT EXISTS site (
    site_id INTEGER PRIMARY KEY AUTOINCREMENT,
    site_name TEXT NOT NULL,
    country_id INTEGER NOT NULL,
    external_site_id TEXT,
    UNIQUE(site_name, country_id),
    FOREIGN KEY (country_id) REFERENCES country(country_id)
);

CREATE TABLE IF NOT EXISTS manufacturer (
    manufacturer_id INTEGER PRIMARY KEY AUTOINCREMENT,
    manufacturer_name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS segment (
    segment_id INTEGER PRIMARY KEY AUTOINCREMENT,
    segment_label TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS top500_list (
    list_id INTEGER PRIMARY KEY AUTOINCREMENT,
    list_number INTEGER NOT NULL UNIQUE,
    year INTEGER NOT NULL,
    month INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS computer (
    computer_id INTEGER PRIMARY KEY AUTOINCREMENT,
    external_system_id TEXT NOT NULL,
    computer_name TEXT NOT NULL,
    year_appear INTEGER,
    UNIQUE(external_system_id, computer_name, year_appear)
);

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