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
let chartInstance = null;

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
    showError('Setup Required: Open app.js on GitHub and replace PASTE_YOUR_PUBLISHED_GOOGLE_SHEET_CSV_URL_HERE with your Google Sheet CSV link.');
    return;
  }

  if (cleanUrl.indexOf('/edit') !== -1) {
    showError('Wrong Link Type: You pasted the Google Sheet edit link. Go to File > Share > Publish to web > select "Results Summary" and "Comma-separated values (.csv)", and paste that link into app.js.');
    return;
  }

  document.getElementById('lastUpdated').textContent = 'Syncing...';
  const separator = cleanUrl.indexOf('?') !== -1 ? '&' : '?';
  const fetchUrl = cleanUrl + separator + 't=' + Date.now();

  fetch(fetchUrl)
    .then(function(res) {
      if (!res.ok) {
        throw new Error('HTTP ' + res.status + ' - Make sure "Results Summary" is Published to Web as CSV.');
      }
      return res.text();
    })
    .then(function(csvText) {
      if (csvText.trim().indexOf('<!DOCTYPE html>') === 0 || csvText.trim().indexOf('<html') === 0) {
        throw new Error('Google returned a login webpage instead of CSV data. Make sure you used File > Share > Publish to web > CSV.');
      }

      const raw = parseCSV(csvText).slice(1);
      parsedRows = raw
        .filter(function(cols) {
          return cols && cols.length >= 9 && cols[0] && cols[0].trim() !== '';
        })
        .map(function(cols, idx) {
          return {
            index: idx + 1,
            name: cols[0],
            fullText: FULL_RESOLUTIONS[idx] || cols[0],
            approve: parseInt(cols[1], 10) || 0,
            reject: parseInt(cols[2], 10) || 0,
            abstain: parseInt(cols[3], 10) || 0,
            total: parseInt(cols[4], 10) || 0,
            approvePct: parseFloat(String(cols[5]).replace('%', '')) || 0,
            rejectPct: parseFloat(String(cols[6]).replace('%', '')) || 0,
            abstainPct: parseFloat(String(cols[7]).replace('%', '')) || 0,
            status: (cols[8] || 'Pending').trim()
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
  const labels = parsedRows.map(function(r) { return 'Resolution ' + r.index; });
  const isPct = chartMode === 'pct';

  const dataApprove = parsedRows.map(function(r) { return isPct ? r.approvePct : r.approve; });
  const dataReject = parsedRows.map(function(r) { return isPct ? r.rejectPct : r.reject; });
  const dataAbstain = parsedRows.map(function(r) { return isPct ? r.abstainPct : r.abstain; });

  if (chartInstance) chartInstance.destroy();

  chartInstance = new Chart(document.getElementById('voteChart'), {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [
        { label: 'Approve', data: dataApprove, backgroundColor: '#16a34a', borderRadius: 4 },
        { label: 'Reject', data: dataReject, backgroundColor: '#dc2626', borderRadius: 4 },
        { label: 'Abstain', data: dataAbstain, backgroundColor: '#94a3b8', borderRadius: 4 }
      ]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        tooltip: {
          callbacks: {
            title: function(items) {
              if (!items || !items.length) return '';
              const idx = items[0].dataIndex;
              return parsedRows[idx] ? parsedRows[idx].fullText : '';
            },
            label: function(ctx) {
              const r = parsedRows[ctx.dataIndex];
              if (!r) return '';
              if (ctx.dataset.label === 'Approve') return ' Approve: ' + r.approve + ' votes (' + r.approvePct + '%)';
              if (ctx.dataset.label === 'Reject') return ' Reject: ' + r.reject + ' votes (' + r.rejectPct + '%)';
              return ' Abstain: ' + r.abstain + ' votes (' + r.abstainPct + '%)';
            }
          }
        }
      },
      scales: {
        x: {
          stacked: true,
          max: isPct ? 100 : undefined,
          title: { display: true, text: isPct ? 'Percentage (%)' : 'Number of Votes' }
        },
        y: { stacked: true }
      }
    }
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
