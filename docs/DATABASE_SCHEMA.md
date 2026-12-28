# Database Schema

PostgreSQL. Forward-only migrations in `database/migrations/`. Money is stored in
integer cents (`price_cents`); times are `timestamptz` in UTC.

## Tables

### users (framework table, extended)
| column | type | notes |
| --- | --- | --- |
| id | bigint PK | |
| name | string | |
| email | string unique | login identity |
| email_verified_at | timestamptz null | |
| password | string | bcrypt hash |
| role | string (enum: `owner`, `staff`) | authorization role, default `staff` |
| remember_token | string null | |
| created_at / updated_at | timestamptz | |

### services
| column | type | notes |
| --- | --- | --- |
| id | bigint PK | |
| slug | string unique | stable URL key |
| name | string | display name |
| description | text | |
| category | string (enum: `routine`, `emergency`, `restorative`, `pediatric`, `cosmetic`) | storefront grouping |
| price_cents | integer | USD cents |
| duration_minutes | integer | slot length in minutes |
| new_patient_only | boolean | e.g. New Patient Exam & X-Rays |
| active | boolean default true | soft visibility toggle |
| answer_summary | text | AEO 40–60 word direct answer |
| sort_order | integer | storefront ordering |
| timestamps | | |

### dentists
| column | type | notes |
| --- | --- | --- |
| id | bigint PK | |
| name | string | e.g. "Dr. Sarah Mitchell" |
| credentials | string | "DDS", "DMD, FAGD" |
| bio | text | E-E-A-T author/expert bio |
| specialties | json (string[]) | |
| active | boolean default true | |
| sort_order | integer | |
| timestamps | | |

### clinic_hours
| column | type | notes |
| --- | --- | --- |
| id | bigint PK | |
| weekday | smallint (0=Sunday … 6=Saturday) | |
| opens_at_minutes | integer | minutes from midnight, local clinic time |
| closes_at_minutes | integer | |
| closed | boolean default false | day fully closed |
| unique (weekday) | | one row per weekday |
| timestamps | | |

### holiday_closures
| column | type | notes |
| --- | --- | --- |
| id | bigint PK | |
| date | date unique | |
| label | string | e.g. "Thanksgiving" |
| timestamps | | |

### appointments
| column | type | notes |
| --- | --- | --- |
| id | bigint PK | |
| service_id | bigint FK → services, cascade | |
| dentist_id | bigint FK → dentists, null on delete, nullable | assigned provider |
| patient_name | string | |
| patient_phone | string | |
| patient_email | string | |
| patient_type | string (enum: `new`, `returning`) | |
| payment_option | string (enum: `insurance`, `self_pay`) | |
| insurance_carrier | string null | e.g. "Delta Dental" |
| insurance_member_id | string null | |
| notes | text null | patient-entered |
| slot_start | timestamptz | **the atomic booking key** |
| status | string (enum: `confirmed`, `completed`, `no_show`, `cancelled`) default `confirmed` | |
| reminder_sent_at | timestamptz null | no-show guard: set once a reminder text has been sent |
| created_at / updated_at | timestamptz | |

**Partial unique index** (the double-booking guard):

```sql
CREATE UNIQUE INDEX appointments_active_slot_unique
  ON appointments (slot_start)
  WHERE status IN ('confirmed', 'completed');
```

One active appointment per slot, clinic-wide. Cancelled/no-show rows free the slot
for rebooking without deleting history. The index is created with raw SQL in the
migration because partial indexes are engine-specific (PostgreSQL + SQLite both
support this syntax).

### demo_states
| column | type | notes |
| --- | --- | --- |
| id | bigint PK | singleton row (id = 1) |
| last_reset_at | timestamptz | set by the hourly demo reset |
| timestamps | | |

## Indexes

- `services.slug` unique, `services.category` indexed (+ active filter)
- `appointments.slot_start` indexed, `appointments.status` indexed,
  `appointments.service_id`, `appointments.dentist_id` FK indexes
- `clinic_hours.weekday` unique
- `holiday_closures.date` unique

## ER summary

```
users 1───* appointments (no direct FK; role-based admin access)
services 1───* appointments
dentists 1───* appointments (nullable)
clinic_hours (1 row per weekday)
holiday_closures (1 row per date)
demo_states (singleton)
```
