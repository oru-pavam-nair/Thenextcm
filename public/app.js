const POLL_ENDPOINT = '/api/results';
const REFRESH_INTERVAL = 3000;

const leaderName = document.getElementById('leaderName');
const etaText = document.getElementById('etaText');
const rateText = document.getElementById('rateText');
const firstVotes = document.getElementById('firstVotes');
const secondVotes = document.getElementById('secondVotes');
const voteGap = document.getElementById('voteGap');
const trendStrength = document.getElementById('trendStrength');
const summaryText = document.getElementById('summaryText');
const refreshButton = document.getElementById('refreshButton');

const history = {
  time: [],
  candidates: {}
};

const themeColors = {
  'K.C. Venugopal': '#38bdf8',
  'V.D. Satheesan': '#22c55e',
  'Ramesh Chennithala': '#fb7185'
};

let shareChart;
let trendChart;
let pressureChart;
let lastSample = null;

function formatNumber(value) {
  return value.toLocaleString('en-IN');
}

function buildCandidateName(item) {
  return item.name || item.candidate_name || item.id || 'Unknown';
}

function getCandidateColor(name) {
  return themeColors[name] || '#8b5cf6';
}

function makeChartConfig(type, labels, datasets) {
  return {
    type,
    data: {
      labels,
      datasets
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: 'nearest',
        intersect: false
      },
      plugins: {
        legend: {
          labels: {
            color: '#cbd5e1',
            font: { size: 13 }
          }
        },
        tooltip: {
          backgroundColor: '#0f172a',
          borderColor: '#334155',
          borderWidth: 1,
          titleColor: '#f8fafc',
          bodyColor: '#e2e8f0'
        }
      },
      scales: {
        x: {
          ticks: { color: '#94a3b8' },
          grid: { color: 'rgba(148, 163, 184, 0.12)' }
        },
        y: {
          ticks: { color: '#94a3b8' },
          grid: { color: 'rgba(148, 163, 184, 0.12)' }
        }
      }
    }
  };
}

function createCharts() {
  const shareCtx = document.getElementById('shareChart').getContext('2d');
  const trendCtx = document.getElementById('trendChart').getContext('2d');
  const pressureCtx = document.getElementById('pressureChart').getContext('2d');

  shareChart = new Chart(shareCtx, {
    type: 'doughnut',
    data: {
      labels: [],
      datasets: [{
        data: [],
        backgroundColor: [],
        borderColor: '#0f172a',
        borderWidth: 2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: '#cbd5e1',
            boxWidth: 16,
            boxHeight: 16,
            generateLabels: function(chart) {
              const data = chart.data;
              if (data.labels.length && data.datasets.length) {
                const total = data.datasets[0].data.reduce((a, b) => a + b, 0);
                return data.labels.map((label, i) => {
                  const value = data.datasets[0].data[i];
                  const percentage = ((value / total) * 100).toFixed(1);
                  return {
                    text: `${label}: ${percentage}%`,
                    fillStyle: data.datasets[0].backgroundColor[i],
                    strokeStyle: data.datasets[0].backgroundColor[i],
                    lineWidth: 1,
                    hidden: false,
                    index: i
                  };
                });
              }
              return [];
            }
          }
        },
        tooltip: {
          backgroundColor: '#0f172a',
          borderColor: '#334155',
          borderWidth: 1
        }
      }
    }
  });

  trendChart = new Chart(trendCtx, makeChartConfig('line', [], []));

  pressureChart = new Chart(pressureCtx, {
    type: 'bar',
    data: {
      labels: [],
      datasets: [{
        label: 'Votes / sec',
        data: [],
        backgroundColor: [],
        borderColor: [],
        borderWidth: 1,
        borderRadius: 8
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: {
          ticks: { color: '#94a3b8' },
          grid: { display: false }
        },
        y: {
          ticks: { color: '#94a3b8' },
          grid: { color: 'rgba(148, 163, 184, 0.12)' }
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: { backgroundColor: '#0f172a', borderColor: '#334155', borderWidth: 1 }
      }
    }
  });
}

function computeRate(sampleA, sampleB) {
  const timeDelta = (new Date(sampleB.at).getTime() - new Date(sampleA.at).getTime()) / 1000;
  if (timeDelta <= 0) return 0;
  return (sampleB.votes - sampleA.votes) / timeDelta;
}

function computeOvertakePrediction(first, second) {
  const gap = first.votes - second.votes;
  const rateGap = second.rate - first.rate;
  if (gap <= 0) {
    return { etaSeconds: 0, status: 'Already tied or ahead' };
  }
  if (rateGap <= 0) {
    return { etaSeconds: null, status: 'No overtake predicted at current pace' };
  }
  const etaSeconds = gap / rateGap;
  return { etaSeconds, status: 'Projected overtaking pace available' };
}

function updateMetrics(candidates, now) {
  const sorted = [...candidates].sort((a, b) => b.votes - a.votes);
  const leader = sorted[0];
  const second = sorted[1] || leader;
  const prediction = computeOvertakePrediction(leader, second);

  leaderName.textContent = `${leader.name} (${leader.percentage.toFixed(1)}%)`;
  firstVotes.textContent = formatNumber(leader.votes);
  secondVotes.textContent = formatNumber(second.votes);
  voteGap.textContent = formatNumber(leader.votes - second.votes);
  rateText.textContent = `${leader.rate.toFixed(2)} / ${second.rate.toFixed(2)} votes/sec`;
  trendStrength.textContent = `${Math.abs(second.rate - leader.rate).toFixed(2)} pts/sec`;

  if (prediction.etaSeconds === null) {
    etaText.textContent = prediction.status;
  } else if (prediction.etaSeconds <= 0) {
    etaText.textContent = 'Overtake imminent';
  } else {
    const minutes = Math.floor(prediction.etaSeconds / 60);
    const seconds = Math.round(prediction.etaSeconds % 60);
    etaText.textContent = `${minutes}m ${seconds}s until second place catches first`; 
  }

  summaryText.textContent = `At ${now}, ${second.name} is gaining ${second.rate.toFixed(2)} votes/sec while ${leader.name} is at ${leader.rate.toFixed(2)} votes/sec. This live forecast uses the latest polling rate, not final polls here.`;
}

function syncCharts(candidates) {
  const labels = candidates.map(c => c.name);
  const values = candidates.map(c => c.votes);
  const colors = candidates.map(c => getCandidateColor(c.name));

  shareChart.data.labels = labels;
  shareChart.data.datasets[0].data = values;
  shareChart.data.datasets[0].backgroundColor = colors;
  shareChart.update();

  pressureChart.data.labels = labels;
  pressureChart.data.datasets[0].data = candidates.map(c => Math.max(c.rate, 0));
  pressureChart.data.datasets[0].backgroundColor = colors;
  pressureChart.data.datasets[0].borderColor = colors;
  pressureChart.update();
}

function updateTrendChart() {
  const labels = history.time.map((timestamp) => new Date(timestamp).toLocaleTimeString('en-IN', { hour12: false }));
  const datasets = Object.entries(history.candidates).map(([name, points]) => ({
    label: name,
    data: points,
    borderColor: getCandidateColor(name),
    backgroundColor: getCandidateColor(name) + '33',
    tension: 0.25,
    fill: true,
    pointRadius: 0
  }));

  trendChart.data.labels = labels;
  trendChart.data.datasets = datasets;
  trendChart.update();
}

function parseResultPayload(data) {
  const rawCandidates = data.candidates || [];
  const now = new Date().toISOString();
  return rawCandidates.map((candidate) => {
    const name = buildCandidateName(candidate);
    const votes = Number(candidate.votes ?? candidate.vote_count ?? 0);
    const percentage = Number(candidate.percentage ?? candidate.percent ?? 0);
    return { id: candidate.id || name, name, votes, percentage, rate: 0, at: now };
  });
}

function storeHistory(candidates) {
  const now = new Date().toISOString();
  history.time.push(now);
  candidates.forEach((candidate) => {
    if (!history.candidates[candidate.name]) {
      history.candidates[candidate.name] = [];
    }
    history.candidates[candidate.name].push(candidate.rate);
  });
  if (history.time.length > 30) {
    history.time.shift();
    Object.keys(history.candidates).forEach((name) => {
      history.candidates[name].shift();
    });
  }
}

async function refreshData() {
  try {
    const response = await fetch(POLL_ENDPOINT);
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    const data = await response.json();
    const candidates = parseResultPayload(data);
    const now = new Date().toLocaleTimeString('en-IN', { hour12: false });

    if (lastSample && lastSample.candidates) {
      candidates.forEach((candidate) => {
        const previous = lastSample.candidates.find((item) => item.name === candidate.name);
        if (previous) {
          candidate.rate = computeRate(previous, candidate);
        }
      });
    }

    storeHistory(candidates);
    const ranked = [...candidates].sort((a, b) => b.votes - a.votes);
    const leader = ranked[0];
    const second = ranked[1] || leader;
    const nowMoment = new Date().toLocaleTimeString('en-IN', { hour12: false });

    updateMetrics(candidates, nowMoment);
    syncCharts(candidates);
    updateTrendChart();

    lastSample = { at: new Date().toISOString(), candidates };
  } catch (error) {
    console.error('Refresh failed:', error);
    summaryText.textContent = 'Unable to refresh live polling data. Check your connection or try again.';
  }
}

refreshButton.addEventListener('click', refreshData);
createCharts();
refreshData();
setInterval(refreshData, REFRESH_INTERVAL);
