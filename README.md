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