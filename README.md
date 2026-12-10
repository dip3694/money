# Money & Wishes

Upload the whole folder (index.html, sw.js, css/, js/ and your apple-touch-icon.png) to the GitHub repo.

- index.html: page layout only
- css/main.css, css/extras.css: styles (extras loads after main)
- js/data-store.js: local data layer (loaded first)
- js/app-core.js: entries, wishes, accounts, search
- js/app-home-lock.js: home, backup, PIN lock, SIP, undo
- js/patch-layout.js, patch-entry.js: small layout fixes
- js/features-split-report.js: split transactions, reports, snapshots
- js/limit-account.js: HDFC limit setting
- js/wish-accounts.js: Summary "Wish Money From" picker

After you edit any css/js file, change ?v=1 to ?v=2 in index.html (and sw.js) so phones load the new version.
