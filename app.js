---

### 2. Full `app.js` Code
Open **`app.js`** on GitHub, select all (`Ctrl + A`), delete everything, paste this entire block, replace `PASTE_YOUR_PUBLISHED_GOOGLE_SHEET_CSV_URL_HERE` on **Line 2** with your `.csv` link, and click **Commit changes**:

```javascript
// PASTE YOUR PUBLISHED GOOGLE SHEET CSV URL INSIDE THE SINGLE QUOTES BELOW:
const CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vR6RnwydKR47J4M_ehmWA77vETXeD96pUl3r6Q7dyvKoIVbru5TDz8S75KMjQbXHiyo8YIuaxf3_gvy/pub?gid=1685911035&single=true&output=csv';

const FULL_RESOLUTIONS = [
  "Resolution 1: installation of motion sensor lights in every floor lobby",
  "Resolution 2: tenant move-in / move-out charges",
  "Resolution 3: collection of residents' personal information, such as their areas of expertise, so that residents can help the society and fellow residents in case of an emergency or need.",
  "Resolution 4: authority of the Committee to disapprove any vendor (e.g., milkman, internet service providers, etc.) who does not comply with society regulations or misbehaves with security personnel.",
  "Resolution 5: penalty charges for damage to society property during shifting or personal work.",
  "Resolution 6: penalty for misuse of the refuge area, common stairs and fire exit stairs after two follow-ups/warnings.",
  "Resolution 7: installation of gate automation and its expenses.",
  "Resolution 8: non-occupancy charges.",
  "Resolution 9: clarification on the authority, roles and responsibilities of the Committee, including in cases of physical violence or misbehavior.",
  "Resolution 10: Penalty will be applied for parking by residents in Vendor parking besides reception"
];

let parsedRows = [];
let currentStatusFilter = 'ALL';
let chartMode = 'pct';

function parseCSV(text) {
  const rows = [];
  let row = [], cell = '', inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text.charAt(i);
    if (c === '"') {
      inQuotes = !inQuotes;
    } else if (c === ',' && !inQuotes) {
      row.push(cell.trim());
      cell = '';
    } else if ((c === '\n' || c === '\r') && !inQuotes) {
      if (cell || row.length) {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = '';
      }
    } else {
      cell += c;
    }
  }
  if (cell || row.length) {
    row.push(cell.trim());
    rows.push(row);
  }
  return rows;
}

function showError(msg) {
  const errBox = document.getElementById('errorMsg');
  errBox.textContent = msg;
  errBox.style.display = 'block';
  document.getElementById('lastUpdated').textContent = 'Sync failed';
}

function loadData() {
  const errBox = document.getElementById('errorMsg');
  const cleanUrl = CSV_URL.trim();

  if (cleanUrl.indexOf('PASTE_YOUR') !== -1 || cleanUrl === '') {
    showError('Setup Required: Edit app.js on GitHub and replace PASTE_YOUR_PUBLISHED_GOOGLE_SHEET_CSV_URL_HERE with your Google Sheet CSV link.');
    return;
  }

  if (cleanUrl.indexOf('/edit') !== -1) {
    showError('Wrong Link Type: You pasted the edit link. Go to File > Share > Publish to web > select "Results Summary" and "Comma-separated values (.csv)", and paste that link into app.js.');
    return;
  }

  document.getElementById('lastUpdated').textContent = 'Syncing...';
  const separator = cleanUrl.indexOf('?') !== -1 ? '&' : '?';
  const fetchUrl = cleanUrl + separator + 't=' + Date.now();

  fetch(fetchUrl)
    .then(function(res) {
      if (!res.ok) throw new Error('HTTP ' + res.status + ' - Make sure "Results Summary" is Published to Web as CSV.');
      return res.text();
    })
    .then(function(csvText) {
      if (csvText.trim().indexOf('<!DOCTYPE html>') === 0 || csvText.trim().indexOf('<html') === 0) {
        throw new Error('Google returned a login page instead of CSV data. Make sure you used File > Share > Publish to web > CSV.');
      }

      const raw = parseCSV(csvText).slice(1);
      parsedRows = raw
        .filter(function(cols) {
          return Array.isArray(cols) && cols.length >= 9 && String(cols.at(0) || '').trim() !== '';
        })
        .map(function(cols, idx) {
          const [resName, app, rej, abs, tot, appP, rejP, absP, status] = cols;
          return {
            index: idx + 1,
            name: String(resName).trim(),
            fullText: FULL_RESOLUTIONS.at(idx) || String(resName).trim(),
            approve: parseInt(app, 10) || 0,
            reject: parseInt(rej, 10) || 0,
            abstain: parseInt(abs, 10) || 0,
            total: parseInt(tot, 10) || 0,
            approvePct: parseFloat(String(appP).replace('%', '')) || 0,
            rejectPct: parseFloat(String(rejP).replace('%', '')) || 0,
            abstainPct: parseFloat(String(absP).replace('%', '')) || 0,
            status: String(status || 'Pending').trim()
          };
        });

      if (parsedRows.length === 0) {
        throw new Error('Connected to CSV, but 0 resolution rows were found. Check that "Results Summary" has 9 columns (A to I) starting on Row 2.');
      }

      errBox.style.display = 'none';
      updateKPIs();
      renderChart();
      renderTable();
      document.getElementById('lastUpdated').textContent = 'Updated: ' + new Date().toLocaleTimeString();
    })
    .catch(function(err) {
      showError('Error loading data: ' + err.message);
    });
}

function updateKPIs() {
  let maxVotes = 0, app = 0, rej = 0, def = 0;
  parsedRows.forEach(function(r) {
    if (r.total > maxVotes) maxVotes = r.total;
    if (r.status === 'Approved') app++;
    else if (r.status === 'Rejected') rej++;
    else def++;
  });
  document.getElementById('kpiTotal').textContent = maxVotes;
  document.getElementById('kpiApproved').textContent = app;
  document.getElementById('kpiRejected').textContent = rej;
  document.getElementById('kpiDeferred').textContent = def;
}

function switchChartMode(mode) {
  chartMode = mode;
  document.getElementById('btnPct').classList.toggle('active', mode === 'pct');
  document.getElementById('btnCount').classList.toggle('active', mode === 'count');
  renderChart();
}

function renderChart() {
  const container = document.getElementById('nativeChart');
  container.innerHTML = '';
  const isPct = chartMode === 'pct';

  parsedRows.forEach(function(r) {
    const appLabel = isPct ? (r.approvePct > 8 ? r.approvePct + '%' : '') : (r.approve > 0 ? r.approve : '');
    const rejLabel = isPct ? (r.rejectPct > 8 ? r.rejectPct + '%' : '') : (r.reject > 0 ? r.reject : '');
    const absLabel = isPct ? (r.abstainPct > 8 ? r.abstainPct + '%' : '') : (r.abstain > 0 ? r.abstain : '');

    container.innerHTML +=
      '<div class="chart-row" title="' + r.fullText.replace(/"/g, '&quot;') + '">' +
        '<div class="chart-label">Resolution ' + r.index + '</div>' +
        '<div class="chart-track">' +
          '<div class="chart-seg seg-app" style="width:' + r.approvePct + '%" title="Approve: ' + r.approve + ' (' + r.approvePct + '%)">' + appLabel + '</div>' +
          '<div class="chart-seg seg-rej" style="width:' + r.rejectPct + '%" title="Reject: ' + r.reject + ' (' + r.rejectPct + '%)">' + rejLabel + '</div>' +
          '<div class="chart-seg seg-abs" style="width:' + r.abstainPct + '%" title="Abstain: ' + r.abstain + ' (' + r.abstainPct + '%)">' + absLabel + '</div>' +
        '</div>' +
        '<span class="badge ' + r.status + '">' + r.status + '</span>' +
      '</div>';
  });
}

function filterStatus(status, btn) {
  currentStatusFilter = status;
  document.querySelectorAll('#statusFilters .btn-outline').forEach(function(b) {
    b.classList.remove('active');
  });
  btn.classList.add('active');
  renderTable();
}

function renderTable() {
  const query = document.getElementById('searchBox').value.toLowerCase();
  const tbody = document.getElementById('tableBody');
  tbody.innerHTML = '';

  parsedRows
    .filter(function(r) {
      const matchesSearch = r.name.toLowerCase().indexOf(query) !== -1 || r.fullText.toLowerCase().indexOf(query) !== -1;
      const matchesStatus = currentStatusFilter === 'ALL'
        || (currentStatusFilter === 'Deferred' && (r.status === 'Deferred' || r.status === 'Pending'))
        || r.status === currentStatusFilter;
      return matchesSearch && matchesStatus;
    })
    .forEach(function(r) {
      tbody.innerHTML +=
        '<tr>' +
          '<td>' +
            '<strong>' + r.name + '</strong>' +
            '<div class="mini-bar">' +
              '<div class="bar-app" style="width:' + r.approvePct + '%"></div>' +
              '<div class="bar-rej" style="width:' + r.rejectPct + '%"></div>' +
              '<div class="bar-abs" style="width:' + r.abstainPct + '%"></div>' +
            '</div>' +
          '</td>' +
          '<td><strong>' + r.approve + '</strong> <span style="color:#64748b">(' + r.approvePct + '%)</span></td>' +
          '<td><strong>' + r.reject + '</strong> <span style="color:#64748b">(' + r.rejectPct + '%)</span></td>' +
          '<td><strong>' + r.abstain + '</strong> <span style="color:#64748b">(' + r.abstainPct + '%)</span></td>' +
          '<td><strong>' + r.total + '</strong></td>' +
          '<td><span class="badge ' + r.status + '">' + r.status + '</span></td>' +
        '</tr>';
    });
}

loadData();
setInterval(loadData, 60000);
