# Compare startup time across two player versions

Did the slowest starts get slower? Compare the 95th percentile of
`video_startup_time` for two versions of the same player in one
[Mux Data daily CSV](https://www.mux.com/docs/guides/export-raw-video-view-data).
This measures time to the first frame of content or a preroll ad.

The example resamples the views 1,000 times to see how much the difference
varies. For the sample that means 100 million draws. A local SQLite worker
keeps this CPU work out of the calling app and lets you come back for the
answer. For a quick comparison without resampling, use the Mux dashboard.

## Run with synthetic views

Use Node.js 24.24+ on 24.x or 26.15.1+ on 26.x, npm and Python 3.10+
(standard library only). Work in a fresh private copy of this directory
on persistent local disk. No Mux account or API key is needed. Installation
downloads the First Worker package. The remaining commands run locally.

```sh
npm install --ignore-scripts
npm test
npm run setup
python3 snapshot.py --sample
node app.mjs save
```

Setup generates `first-job/` for [the comparison function](report.mjs).
The sample groups 100,000 synthetic CSV rows into `snapshot.json`. Save
queues one request named `startup-1`. Expect `pending`.

Close the terminal, even if you missed the save reply. From the **same
directory** in a new terminal, check the saved request without submitting it.

```sh
node app.mjs check
```

Only if it says `pending` and no worker is active, run the worker once.

```sh
npm run work
node app.mjs check
```

Expect 50,000 views per version. The p95 rose from 1,350 to 1,550 ms.
`changeMs` is +200 and `resampledRangeMs` is `[150, 250]`. Check again
to read the same result. If work stops early, check first. An unfinished
calculation can restart from the beginning. On a conflict or an unknown
outcome stop and restore the original folder, queue and snapshot.

## Use one daily file

In a separate fresh copy, run the same steps but replace the sample command
with the following. Substitute the file path, exact player name and two version
labels, older first. Keep private exports outside the project.

```sh
python3 snapshot.py ../daily.csv.gz "Web" "1.0" "1.1"
```

Use a complete UTF-8 daily export (v2+, CSV or gzip). The reader selects
`player_name`, `player_version` and `video_startup_time` by header.
It counts empty durations as missing and excludes them from p95. Each version
needs 100–100,000 measured views. Durations outside 0–600,000 ms stop the
import. Timings round up to 50 ms bins. Only player labels, missing counts
and histograms go into the snapshot, capped at 256 KiB.

Each draw samples views with replacement within one version. The range shows
the 2.5th and 97.5th percentiles of the resampled p95 differences. A fixed
seed makes the calculation repeatable. These are descriptive results for
the two groups of views. Viewers can repeat, and devices, ads and traffic
mix can differ between versions. The comparison cannot establish what caused
a change. This single-operator example has no user accounts or access controls.
