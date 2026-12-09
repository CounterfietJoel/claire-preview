// Site configuration. This is the only file you need to edit to connect live data.
//
// 1. Import the CSV files from /data into one Google Sheet, one tab per file,
//    keeping the tab names below (meta, stats, events, ...).
// 2. Share the Sheet as "Anyone with the link: Viewer".
// 3. Paste the Sheet ID (the long string between /d/ and /edit in its URL) below.
//
// Leave SHEET_ID empty to use the CSV files in /data instead.
window.SITE_CONFIG = {
  SHEET_ID: "",
  TABS: ["meta", "stats", "events", "practice", "research", "survey", "resources", "roadmap", "blog", "highlights", "team"],
  // Show a "Sample" badge on rows whose `sample` column is "yes". Set to false before launch
  // only once every sample row has been replaced.
  SHOW_SAMPLE_BADGES: false,
};
