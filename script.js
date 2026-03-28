const dataBody = document.getElementById('dataBody');
const addRowBtn = document.getElementById('addRowBtn');
const plotBtn = document.getElementById('plotBtn');
const applyJoinBtn = document.getElementById('applyJoinBtn');
const toggleGridBtn = document.getElementById('toggleGridBtn');
const resetLinesBtn = document.getElementById('resetLinesBtn');
const clearAllBtn = document.getElementById('clearAllBtn');
const message = document.getElementById('message');

const graphTitleInput = document.getElementById('graphTitle');
const xAxisNameInput = document.getElementById('xAxisName');
const yAxisNameInput = document.getElementById('yAxisName');

const canvas = document.getElementById('chartCanvas');
const ctx = canvas.getContext('2d');

const margins = { top: 80, right: 40, bottom: 90, left: 90 };
const MINOR_DIVISIONS_PER_UNIT = 5;

let plottedPoints = [];
let selectedPointIndices = [];
let segments = [];
let plotReady = false;
let drawnMode = 'manual';
let showGridlines = true;

function getJoinMode() {
  const selected = document.querySelector('input[name="joinMode"]:checked');
  return selected ? selected.value : 'manual';
}

function updateGridToggleButton() {
  toggleGridBtn.textContent = `Gridlines: ${showGridlines ? 'On' : 'Off'}`;
}

function showMessage(text, isError = true) {
  message.textContent = text;
  message.style.color = isError ? '#b42318' : '#157347';
}

function clearMessage() {
  showMessage('', true);
}

function addRow(xValue = '', yValue = '') {
  const row = document.createElement('tr');
  row.innerHTML = `
    <td><input type="number" step="any" class="x-input" value="${xValue}" /></td>
    <td><input type="number" step="any" class="y-input" value="${yValue}" /></td>
    <td><button type="button" class="remove-row">Remove</button></td>
  `;

  row.querySelector('.remove-row').addEventListener('click', () => {
    row.remove();
    if (!dataBody.children.length) addRow();
  });

  dataBody.appendChild(row);
}

function getRowsData() {
  const rows = [...dataBody.querySelectorAll('tr')];
  const values = [];

  for (const row of rows) {
    const x = row.querySelector('.x-input').value.trim();
    const y = row.querySelector('.y-input').value.trim();

    if (x === '' && y === '') continue;
    if (x === '' || y === '') throw new Error('Each row must have both an x value and a y value.');

    const xNum = Number(x);
    const yNum = Number(y);

    if (!Number.isFinite(xNum) || !Number.isFinite(yNum)) {
      throw new Error('All values must be valid numbers.');
    }

    values.push({ x: xNum, y: yNum });
  }

  if (values.length < 2) throw new Error('Please enter at least 2 complete data points.');
  return values;
}

function getIntegerScaleBounds(values, key) {
  const nums = values.map(v => v[key]);
  let min = Math.floor(Math.min(...nums, 0));
  let max = Math.ceil(Math.max(...nums, 0));

  if (min === max) {
    if (min === 0) {
      min = -1;
      max = 1;
    } else if (min > 0) {
      min = 0;
      max += 1;
    } else {
      min -= 1;
      max = 0;
    }
  }

  return { min, max };
}

function mapX(value, min, max) {
  const plotWidth = canvas.width - margins.left - margins.right;
  return margins.left + ((value - min) / (max - min)) * plotWidth;
}

function mapY(value, min, max) {
  const plotHeight = canvas.height - margins.top - margins.bottom;
  return canvas.height - margins.bottom - ((value - min) / (max - min)) * plotHeight;
}

function drawXMarker(x, y, size = 8, selected = false) {
  ctx.save();
  ctx.lineWidth = selected ? 3.5 : 2.5;
  ctx.strokeStyle = selected ? '#dc2626' : '#111827';
  ctx.beginPath();
  ctx.moveTo(x - size, y - size);
  ctx.lineTo(x + size, y + size);
  ctx.moveTo(x + size, y - size);
  ctx.lineTo(x - size, y + size);
  ctx.stroke();
  ctx.restore();
}

function drawGridlines(xMin, xMax, yMin, yMax) {
  if (!showGridlines) return;

  ctx.save();
  ctx.strokeStyle = '#edf1f7';
  ctx.lineWidth = 1;

  for (let x = xMin; x < xMax; x += 1) {
    for (let i = 1; i < MINOR_DIVISIONS_PER_UNIT; i++) {
      const minorValue = x + (i / MINOR_DIVISIONS_PER_UNIT);
      if (minorValue >= xMax) continue;
      const px = mapX(minorValue, xMin, xMax);
      ctx.beginPath();
      ctx.moveTo(px, margins.top);
      ctx.lineTo(px, canvas.height - margins.bottom);
      ctx.stroke();
    }
  }

  for (let y = yMin; y < yMax; y += 1) {
    for (let i = 1; i < MINOR_DIVISIONS_PER_UNIT; i++) {
      const minorValue = y + (i / MINOR_DIVISIONS_PER_UNIT);
      if (minorValue >= yMax) continue;
      const py = mapY(minorValue, yMin, yMax);
      ctx.beginPath();
      ctx.moveTo(margins.left, py);
      ctx.lineTo(canvas.width - margins.right, py);
      ctx.stroke();
    }
  }
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = '#dbe3ef';
  ctx.lineWidth = 1;

  for (let x = xMin; x <= xMax; x += 1) {
    const px = mapX(x, xMin, xMax);
    ctx.beginPath();
    ctx.moveTo(px, margins.top);
    ctx.lineTo(px, canvas.height - margins.bottom);
    ctx.stroke();
  }

  for (let y = yMin; y <= yMax; y += 1) {
    const py = mapY(y, yMin, yMax);
    ctx.beginPath();
    ctx.moveTo(margins.left, py);
    ctx.lineTo(canvas.width - margins.right, py);
    ctx.stroke();
  }
  ctx.restore();
}

function drawAxes(xBounds, yBounds, title, xLabel, yLabel) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const xMin = xBounds.min;
  const xMax = xBounds.max;
  const yMin = yBounds.min;
  const yMax = yBounds.max;

  drawGridlines(xMin, xMax, yMin, yMax);

  const axisX = mapX(0, xMin, xMax);
  const axisY = mapY(0, yMin, yMax);

  ctx.save();
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.moveTo(axisX, margins.top);
  ctx.lineTo(axisX, canvas.height - margins.bottom);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(margins.left, axisY);
  ctx.lineTo(canvas.width - margins.right, axisY);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#111827';
  ctx.textAlign = 'center';

  ctx.font = 'bold 24px Arial';
  ctx.fillText(title || 'Scatter Plot', canvas.width / 2, 38);

  ctx.font = 'bold 18px Arial';
  ctx.fillText(xLabel || 'X Axis', canvas.width / 2, canvas.height - 26);

  ctx.save();
  ctx.translate(28, canvas.height / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(yLabel || 'Y Axis', 0, 0);
  ctx.restore();

  ctx.font = '14px Arial';
  ctx.fillStyle = '#374151';

  ctx.textAlign = 'center';
  for (let x = xMin; x <= xMax; x += 1) {
    const px = mapX(x, xMin, xMax);
    ctx.strokeStyle = '#111827';
    ctx.beginPath();
    ctx.moveTo(px, axisY - 6);
    ctx.lineTo(px, axisY + 6);
    ctx.stroke();
    ctx.fillText(String(x), px, axisY + 24);
  }

  ctx.textAlign = 'right';
  for (let y = yMin; y <= yMax; y += 1) {
    const py = mapY(y, yMin, yMax);
    ctx.strokeStyle = '#111827';
    ctx.beginPath();
    ctx.moveTo(axisX - 6, py);
    ctx.lineTo(axisX + 6, py);
    ctx.stroke();
    ctx.fillText(String(y), axisX - 10, py + 4);
  }
  ctx.restore();
}

function sortByX(points) {
  return [...points].sort((a, b) => a.x - b.x);
}

function drawManualSegments() {
  ctx.save();
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 2.5;
  for (const seg of segments) {
    const a = plottedPoints[seg.from];
    const b = plottedPoints[seg.to];
    ctx.beginPath();
    ctx.moveTo(a.px, a.py);
    ctx.lineTo(b.px, b.py);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSmoothCurve(points) {
  if (points.length < 2) return;
  const sorted = sortByX(points);

  ctx.save();
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(sorted[0].px, sorted[0].py);

  for (let i = 0; i < sorted.length - 1; i++) {
    const p0 = sorted[i === 0 ? i : i - 1];
    const p1 = sorted[i];
    const p2 = sorted[i + 1];
    const p3 = sorted[i + 2 < sorted.length ? i + 2 : i + 1];

    const cp1x = p1.px + (p2.px - p0.px) / 6;
    const cp1y = p1.py + (p2.py - p0.py) / 6;
    const cp2x = p2.px - (p3.px - p1.px) / 6;
    const cp2y = p2.py - (p3.py - p1.py) / 6;

    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.px, p2.py);
  }

  ctx.stroke();
  ctx.restore();
}

function linearRegression(points) {
  const n = points.length;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;

  for (const p of points) {
    sumX += p.x;
    sumY += p.y;
    sumXY += p.x * p.y;
    sumXX += p.x * p.x;
  }

  const denominator = n * sumXX - sumX * sumX;
  const slope = denominator === 0 ? 0 : (n * sumXY - sumX * sumY) / denominator;
  const intercept = (sumY - slope * sumX) / n;
  return { slope, intercept };
}

function solve3x3(matrix, vector) {
  const m = matrix.map((row, i) => [...row, vector[i]]);
  const size = 3;

  for (let col = 0; col < size; col++) {
    let pivot = col;
    for (let row = col + 1; row < size; row++) {
      if (Math.abs(m[row][col]) > Math.abs(m[pivot][col])) pivot = row;
    }

    if (Math.abs(m[pivot][col]) < 1e-12) return null;
    [m[col], m[pivot]] = [m[pivot], m[col]];

    const pivotVal = m[col][col];
    for (let j = col; j <= size; j++) m[col][j] /= pivotVal;

    for (let row = 0; row < size; row++) {
      if (row === col) continue;
      const factor = m[row][col];
      for (let j = col; j <= size; j++) m[row][j] -= factor * m[col][j];
    }
  }

  return [m[0][3], m[1][3], m[2][3]];
}

function quadraticRegression(points) {
  const n = points.length;
  let sx = 0;
  let sx2 = 0;
  let sx3 = 0;
  let sx4 = 0;
  let sy = 0;
  let sxy = 0;
  let sx2y = 0;

  for (const p of points) {
    const x = p.x;
    const y = p.y;
    const x2 = x * x;
    sx += x;
    sx2 += x2;
    sx3 += x2 * x;
    sx4 += x2 * x2;
    sy += y;
    sxy += x * y;
    sx2y += x2 * y;
  }

  const matrix = [
    [sx4, sx3, sx2],
    [sx3, sx2, sx],
    [sx2, sx, n]
  ];
  const vector = [sx2y, sxy, sy];
  const solution = solve3x3(matrix, vector);
  if (!solution) return null;
  const [a, b, c] = solution;
  return { a, b, c };
}

function drawBestFitLine(points) {
  if (points.length < 2) return;
  const { slope, intercept } = linearRegression(points);
  const xValues = points.map(point => point.x);
  const x1 = Math.min(...xValues);
  const x2 = Math.max(...xValues);
  const y1 = slope * x1 + intercept;
  const y2 = slope * x2 + intercept;

  ctx.save();
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(mapX(x1, canvas._xBounds.min, canvas._xBounds.max), mapY(y1, canvas._yBounds.min, canvas._yBounds.max));
  ctx.lineTo(mapX(x2, canvas._xBounds.min, canvas._xBounds.max), mapY(y2, canvas._yBounds.min, canvas._yBounds.max));
  ctx.stroke();
  ctx.restore();
}

function drawBestFitCurve(points) {
  if (points.length < 3) {
    showMessage('Best fit curve needs at least 3 points. Showing scatter only.', true);
    return;
  }

  const coeffs = quadraticRegression(points);
  if (!coeffs) {
    showMessage('Could not calculate a best fit curve for this data.', true);
    return;
  }

  const { a, b, c } = coeffs;
  const xValues = points.map(point => point.x);
  const startX = Math.min(...xValues);
  const endX = Math.max(...xValues);
  const steps = 180;

  ctx.save();
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 2.5;
  ctx.beginPath();

  for (let i = 0; i <= steps; i++) {
    const x = startX + (i / steps) * (endX - startX);
    const y = a * x * x + b * x + c;
    const px = mapX(x, canvas._xBounds.min, canvas._xBounds.max);
    const py = mapY(y, canvas._yBounds.min, canvas._yBounds.max);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }

  ctx.stroke();
  ctx.restore();
}

function redrawPlot() {
  if (!plotReady || !plottedPoints.length) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    return;
  }

  const xBounds = canvas._xBounds;
  const yBounds = canvas._yBounds;
  const title = graphTitleInput.value.trim();
  const xLabel = xAxisNameInput.value.trim();
  const yLabel = yAxisNameInput.value.trim();

  drawAxes(xBounds, yBounds, title, xLabel, yLabel);

  if (drawnMode === 'manual') {
    drawManualSegments();
  } else if (drawnMode === 'curve') {
    drawSmoothCurve(plottedPoints);
  } else if (drawnMode === 'bestFitLine') {
    drawBestFitLine(plottedPoints);
  } else if (drawnMode === 'bestFitCurve') {
    drawBestFitCurve(plottedPoints);
  }

  plottedPoints.forEach((point, index) => {
    drawXMarker(point.px, point.py, 8, selectedPointIndices.includes(index));
  });
}

function plotGraph() {
  try {
    const values = getRowsData();
    clearMessage();

    const xBounds = getIntegerScaleBounds(values, 'x');
    const yBounds = getIntegerScaleBounds(values, 'y');

    canvas._xBounds = xBounds;
    canvas._yBounds = yBounds;

    plottedPoints = values.map(point => ({
      ...point,
      px: mapX(point.x, xBounds.min, xBounds.max),
      py: mapY(point.y, yBounds.min, yBounds.max)
    }));

    selectedPointIndices = [];
    segments = [];
    plotReady = true;
    drawnMode = getJoinMode();
    redrawPlot();

    if (drawnMode === 'manual') {
      showMessage('Graph plotted. Click one X, then another X, to join any pair manually.', false);
    } else {
      showMessage('Graph plotted with the selected join option.', false);
    }
  } catch (error) {
    plotReady = false;
    plottedPoints = [];
    selectedPointIndices = [];
    segments = [];
    redrawPlot();
    showMessage(error.message, true);
  }
}

function applyJoinOption() {
  if (!plotReady) {
    showMessage('Plot the graph first before applying a join option.', true);
    return;
  }

  selectedPointIndices = [];
  segments = [];
  drawnMode = getJoinMode();
  clearMessage();
  redrawPlot();

  const messages = {
    manual: 'Manual mode selected. Click one X, then another X, to join any pair.',
    curve: 'Smooth curve applied.',
    bestFitLine: 'Best fit line applied.',
    bestFitCurve: 'Best fit curve applied.'
  };

  if (!message.textContent) {
    showMessage(messages[drawnMode] || 'Join option applied.', false);
  }
}

function resetLines() {
  selectedPointIndices = [];
  segments = [];
  drawnMode = 'manual';
  const manualRadio = document.querySelector('input[name="joinMode"][value="manual"]');
  if (manualRadio) manualRadio.checked = true;
  redrawPlot();

  if (plotReady) {
    showMessage('Joined lines reset. Click one X, then another X, to draw lines again.', false);
  } else {
    clearMessage();
  }
}

function clearAll() {
  graphTitleInput.value = '';
  xAxisNameInput.value = '';
  yAxisNameInput.value = '';
  dataBody.innerHTML = '';
  addRow();
  addRow();
  addRow();
  plottedPoints = [];
  selectedPointIndices = [];
  segments = [];
  plotReady = false;
  drawnMode = 'manual';
  showGridlines = true;
  updateGridToggleButton();
  const manualRadio = document.querySelector('input[name="joinMode"][value="manual"]');
  if (manualRadio) manualRadio.checked = true;
  redrawPlot();
  clearMessage();
}

function toggleGridlines() {
  showGridlines = !showGridlines;
  updateGridToggleButton();
  redrawPlot();

  if (plotReady) {
    showMessage(`Gridlines turned ${showGridlines ? 'on' : 'off'}.`, false);
  }
}

function getCanvasCoords(event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;

  let clientX;
  let clientY;

  if (event.touches && event.touches.length > 0) {
    clientX = event.touches[0].clientX;
    clientY = event.touches[0].clientY;
  } else {
    clientX = event.clientX;
    clientY = event.clientY;
  }

  return {
    x: (clientX - rect.left) * scaleX,
    y: (clientY - rect.top) * scaleY
  };
}

function handlePointSelection(event) {
  if (!plotReady || !plottedPoints.length) return;
  if (drawnMode !== 'manual') return;

  const { x, y } = getCanvasCoords(event);

  const hitIndex = plottedPoints.findIndex((point) => {
    const dx = x - point.px;
    const dy = y - point.py;
    return Math.sqrt(dx * dx + dy * dy) <= 16;
  });

  if (hitIndex === -1) return;

  if (selectedPointIndices.length === 0) {
    selectedPointIndices = [hitIndex];
    redrawPlot();
    showMessage('First X selected. Click another X to join them.', false);
    return;
  }

  const firstIndex = selectedPointIndices[0];

  if (firstIndex === hitIndex) {
    showMessage('Choose a different X to create a joined line.', true);
    return;
  }

  const duplicateSegment = segments.some(seg => (
    (seg.from === firstIndex && seg.to === hitIndex) ||
    (seg.from === hitIndex && seg.to === firstIndex)
  ));

  if (duplicateSegment) {
    selectedPointIndices = [hitIndex];
    redrawPlot();
    showMessage('Those two X marks are already joined. Pick another X.', true);
    return;
  }

  segments.push({ from: firstIndex, to: hitIndex });
  selectedPointIndices = [];
  redrawPlot();
  showMessage('Line drawn. Click one X, then another X, to draw the next line.', false);
}

addRowBtn.addEventListener('click', () => addRow());
plotBtn.addEventListener('click', plotGraph);
applyJoinBtn.addEventListener('click', applyJoinOption);
toggleGridBtn.addEventListener('click', toggleGridlines);
resetLinesBtn.addEventListener('click', resetLines);
clearAllBtn.addEventListener('click', clearAll);

canvas.addEventListener('click', handlePointSelection);
canvas.addEventListener('touchstart', (event) => {
  handlePointSelection(event);
  event.preventDefault();
}, { passive: false });

graphTitleInput.addEventListener('input', redrawPlot);
xAxisNameInput.addEventListener('input', redrawPlot);
yAxisNameInput.addEventListener('input', redrawPlot);

document.querySelectorAll('input[name="joinMode"]').forEach(radio => {
  radio.addEventListener('change', () => {
    if (!plotReady) return;
    drawnMode = getJoinMode();
    selectedPointIndices = [];
    segments = [];
    clearMessage();
    redrawPlot();
  });
});

updateGridToggleButton();
clearAll();
