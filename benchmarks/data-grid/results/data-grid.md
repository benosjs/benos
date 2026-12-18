1-min load average 1.51 → 1.69.

| Workload | Benos median (p25–p75) | TanStack median (p25–p75) | Benos / TanStack |
| --- | --- | --- | --- |
| mount 10k (work) | 3.60 ms (3.50–3.65) | 4.90 ms (4.90–5.10) | 0.73× |
| mount 10k (to paint) | 6.80 ms (5.35–7.25) | 6.20 ms (5.95–7.15) | 1.10× |
| mount 100k (work) | 3.70 ms (3.60–3.75) | 22.30 ms (21.90–22.85) | 0.17× |
| mount 100k (to paint) | 4.40 ms (4.35–18.00) | 33.80 ms (32.05–34.65) | 0.13× |
| scroll 100 steps (work) | 96.80 ms (92.10–98.35) | 91.50 ms (89.30–94.80) | 1.06× |
| scroll 50 jumps (work) | 88.40 ms (83.35–91.30) | 94.00 ms (91.10–95.75) | 0.94× |
| sort 100k number (work) | 43.70 ms (42.75–44.80) | 133.70 ms (132.45–136.20) | 0.33× |
| sort 100k number (to paint) | 44.40 ms (43.45–45.50) | 150.10 ms (133.85–151.40) | 0.30× |
| sort 100k text (work) | 97.20 ms (96.70–98.05) | 136.80 ms (134.95–137.90) | 0.71× |
| sort 100k text (to paint) | 97.90 ms (97.40–98.70) | 151.20 ms (150.35–151.20) | 0.65× |
