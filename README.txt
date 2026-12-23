KIDRON SECURITY ID

TEST ON YOUR COMPUTER FIRST
1. Install Node.js (LTS) from nodejs.org, once only.
2. Unzip the whole folder.
3. Windows: double-click start-windows.bat.
   Mac: open Terminal, type "cd " , drag the folder in, press Enter, then type: node local.js
4. Open http://localhost:3000  (PIN 122693). If the page does not load, refresh it.
Opening index.html directly will not work.

PUT IT ONLINE (Vercel)
1. Sign in at vercel.com, then open vercel.com/drop
2. Drag Kidron_Security_ID_website.zip onto the page, name the project, click Deploy.
3. Open the link Vercel gives you. PIN: 122693

CHANGE THE PIN (recommended)
Vercel > your project > Settings > Environment Variables > add ID_PIN = your new 6-digit PIN, then redeploy.

USE IT
1. Type each guard, or Import Excel (up to 20). "Download template" gives the right columns.
2. Click each guard, then upload their photo and signature (PNG or JPG). They are not saved in Excel.
3. Choose DOC or PDF and the paper size, then Download IDs.
4. Print at Actual size, double-sided, flip on short edge. Test one sheet first.

GOOD TO KNOW
- 5 wrong PIN tries locks the screen until the next day. With no database this is basic protection only.
  For local testing: stop and restart node local.js, then use a new private window.
- The first slot is an example to fill in. It cannot be removed.
- Each guard can have a signature: "Add signature" (dark ink on white paper). Signatures are not saved in Excel.
- No database. Data disappears when the page is closed: Export Excel to keep it. Photos are not saved in Excel.
- In the DOC file each ID is a picture. To change text, edit on the website and download again.
- Keep this folder private: it holds the HR and GM signatures.
