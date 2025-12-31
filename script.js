
// DOM Elements
const textA = document.getElementById('textA');
const textB = document.getElementById('textB');
const originalLines = document.getElementById('originalLines');
const originalChars = document.getElementById('originalChars');
const modifiedLines = document.getElementById('modifiedLines');
const modifiedChars = document.getElementById('modifiedChars');
const compareBtn = document.getElementById('compareBtn');
const clearBtn = document.getElementById('clearBtn');
const exampleBtn = document.getElementById('exampleBtn');
const swapBtn = document.getElementById('swapBtn');
const themeToggle = document.getElementById('themeToggle');
const compareMode = document.getElementById('compareMode');

// View elements
const viewTabs = document.querySelectorAll('.view-tab');
const resultViews = document.querySelectorAll('.result-view');
const summaryCards = document.getElementById('summaryCards');

// Summary elements
const sameCount = document.getElementById('sameCount');
const addedCount = document.getElementById('addedCount');
const removedCount = document.getElementById('removedCount');
const changedCount = document.getElementById('changedCount');

// Result content elements
const sideBySideLeft = document.getElementById('sideBySideLeft');
const sideBySideRight = document.getElementById('sideBySideRight');
const unifiedContent = document.getElementById('unifiedContent');
const differencesContent = document.getElementById('differencesContent');
const summaryContent = document.getElementById('summaryContent');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    loadJSONExample();
    updateStats();
    setupAutoCompare();

    // Set initial theme based on preference
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        document.body.classList.add('dark-mode');
        themeToggle.innerHTML = '<i class="fas fa-sun"></i>';
    }
});

// Update text statistics
function updateStats() {
    const linesA = textA.value.split('\n').length;
    const charsA = textA.value.length;
    const linesB = textB.value.split('\n').length;
    const charsB = textB.value.length;

    originalLines.textContent = `${linesA} line${linesA !== 1 ? 's' : ''}`;
    originalChars.textContent = `${charsA} char${charsA !== 1 ? 's' : ''}`;
    modifiedLines.textContent = `${linesB} line${linesB !== 1 ? 's' : ''}`;
    modifiedChars.textContent = `${charsB} char${charsB !== 1 ? 's' : ''}`;
}

// Auto compare setup
function setupAutoCompare() {
    let timeout;

    function scheduleCompare() {
        clearTimeout(timeout);
        timeout = setTimeout(() => {
            if (textA.value.trim() && textB.value.trim()) {
                compareTexts();
            }
        }, 1000);
    }

    textA.addEventListener('input', () => {
        updateStats();
        scheduleCompare();
    });

    textB.addEventListener('input', () => {
        updateStats();
        scheduleCompare();
    });
}

// Main compare function
function compareTexts() {
    if (!textA.value.trim() && !textB.value.trim()) {
        return;
    }

    // Get compare options
    const options = {
        ignoreWhitespace: document.getElementById('ignoreWhitespace').checked,
        ignoreCase: document.getElementById('ignoreCase').checked,
        ignoreEmptyLines: document.getElementById('ignoreEmptyLines').checked,
        ignoreNumbers: document.getElementById('ignoreNumbers').checked,
        mode: compareMode.value
    };

    // Process texts based on mode
    let processedTextA = processText(textA.value, options);
    let processedTextB = processText(textB.value, options);

    // Calculate diff
    const diff = calculateDiff(processedTextA, processedTextB, options);

    // Update summary
    updateSummary(diff);

    // Render all views
    renderSideBySide(diff);
    renderUnified(diff);
    renderDifferences(diff);
    renderSummary(diff);

    // Show summary cards
    summaryCards.style.display = 'grid';
}

// Process text based on options
function processText(text, options) {
    let lines = text.split('\n');

    // Apply options
    if (options.ignoreEmptyLines) {
        lines = lines.filter(line => line.trim() !== '');
    }

    if (options.ignoreWhitespace) {
        lines = lines.map(line => line.trim());
    }

    if (options.ignoreCase) {
        lines = lines.map(line => line.toLowerCase());
    }

    if (options.ignoreNumbers) {
        lines = lines.map(line => line.replace(/\d+/g, ''));
    }

    // Special processing for JSON mode
    if (options.mode === 'json') {
        try {
            const obj = JSON.parse(text);
            return JSON.stringify(obj, null, 2).split('\n');
        } catch (e) {
            console.warn('Invalid JSON, falling back to plain text');
        }
    }

    return lines;
}

// Diff algorithm
function calculateDiff(linesA, linesB, options) {
    const result = {
        same: [],
        added: [],
        removed: [],
        changed: []
    };

    // Create maps for faster lookup
    const mapA = new Map();
    linesA.forEach((line, index) => {
        const key = options.ignoreWhitespace ? line.trim() : line;
        mapA.set(key, index);
    });

    const mapB = new Map();
    linesB.forEach((line, index) => {
        const key = options.ignoreWhitespace ? line.trim() : line;
        mapB.set(key, index);
    });

    // Find same lines
    linesA.forEach((line, indexA) => {
        const key = options.ignoreWhitespace ? line.trim() : line;
        if (mapB.has(key)) {
            const indexB = mapB.get(key);
            result.same.push({
                lineA: indexA + 1,
                lineB: indexB + 1,
                contentA: line,
                contentB: linesB[indexB]
            });
        }
    });

    // Find removed lines
    linesA.forEach((line, indexA) => {
        const key = options.ignoreWhitespace ? line.trim() : line;
        if (!mapB.has(key)) {
            result.removed.push({
                line: indexA + 1,
                content: line
            });
        }
    });

    // Find added lines
    linesB.forEach((line, indexB) => {
        const key = options.ignoreWhitespace ? line.trim() : line;
        if (!mapA.has(key)) {
            result.added.push({
                line: indexB + 1,
                content: line
            });
        }
    });

    // Find changed lines (partial matches for word-level changes)
    linesA.forEach((lineA, indexA) => {
        const keyA = options.ignoreWhitespace ? lineA.trim() : lineA;
        if (!mapB.has(keyA)) {
            // Check if this is a changed line (not completely different)
            const similarLine = findSimilarLine(lineA, linesB, options);
            if (similarLine) {
                result.changed.push({
                    lineA: indexA + 1,
                    lineB: similarLine.index + 1,
                    contentA: lineA,
                    contentB: similarLine.content
                });

                // Remove from added/removed if it's actually a change
                result.removed = result.removed.filter(r => r.content !== lineA);
                result.added = result.added.filter(a => a.content !== similarLine.content);
            }
        }
    });

    return result;
}

// Find similar lines for change detection
function findSimilarLine(lineA, linesB, options) {
    const wordsA = lineA.split(/\s+/).filter(w => w.length > 0);

    for (let i = 0; i < linesB.length; i++) {
        const lineB = linesB[i];
        const wordsB = lineB.split(/\s+/).filter(w => w.length > 0);

        // Check if more than 50% of words match
        const commonWords = wordsA.filter(w =>
            wordsB.some(wb => options.ignoreCase ?
                w.toLowerCase() === wb.toLowerCase() : w === wb)
        );

        if (commonWords.length > 0 &&
            commonWords.length / Math.max(wordsA.length, wordsB.length) > 0.3) {
            return { index: i, content: lineB };
        }
    }

    return null;
}

// Update summary cards
function updateSummary(diff) {
    sameCount.textContent = diff.same.length;
    addedCount.textContent = diff.added.length;
    removedCount.textContent = diff.removed.length;
    changedCount.textContent = diff.changed.length;
}

// Render side by side view
function renderSideBySide(diff) {
    // Left side (original with removed/changed)
    let leftHTML = '';
    let rightHTML = '';

    // Combine all lines for display
    const maxLines = Math.max(
        diff.same.length + diff.removed.length + diff.changed.length,
        diff.same.length + diff.added.length + diff.changed.length
    );

    for (let i = 0; i < maxLines; i++) {
        // This is a simplified rendering - in a real app you'd want more sophisticated line mapping
        leftHTML += renderLine('left', i, diff);
        rightHTML += renderLine('right', i, diff);
    }

    sideBySideLeft.innerHTML = leftHTML || '<div class="line line-same">No differences found</div>';
    sideBySideRight.innerHTML = rightHTML || '<div class="line line-same">No differences found</div>';
}

function renderLine(side, index, diff) {
    // Simplified line rendering
    if (index < diff.same.length) {
        return `
    <div class="line line-same">
        <span class="line-number">${index + 1}</span>
        <span class="line-content">${escapeHtml(diff.same[index].contentA)}</span>
    </div>
    `;
    } else if (side === 'left' && index - diff.same.length < diff.removed.length) {
        const remIndex = index - diff.same.length;
        return `
    <div class="line line-removed">
        <span class="line-number">${diff.removed[remIndex].line}</span>
        <span class="line-content">${escapeHtml(diff.removed[remIndex].content)}</span>
    </div>
    `;
    } else if (side === 'right' && index - diff.same.length < diff.added.length) {
        const addIndex = index - diff.same.length;
        return `
    <div class="line line-added">
        <span class="line-number">${diff.added[addIndex].line}</span>
        <span class="line-content">${escapeHtml(diff.added[addIndex].content)}</span>
    </div>
    `;
    }

    return '';
}

// Render unified view
function renderUnified(diff) {
    let html = '';

    // Show same lines
    diff.same.forEach((item, index) => {
        html += `
                    <div class="line line-same">
                        <span class="line-number">${item.lineA}</span>
                        <span class="line-content">${escapeHtml(item.contentA)}</span>
                    </div>
                `;
    });

    // Show removed lines
    diff.removed.forEach(item => {
        html += `
                    <div class="line line-removed">
                        <span class="line-number">${item.line}</span>
                        <span class="line-content">- ${escapeHtml(item.content)}</span>
                    </div>
                `;
    });

    // Show added lines
    diff.added.forEach(item => {
        html += `
                    <div class="line line-added">
                        <span class="line-number">${item.line}</span>
                        <span class="line-content">+ ${escapeHtml(item.content)}</span>
                    </div>
                `;
    });

    unifiedContent.innerHTML = html || '<div class="line line-same">No differences found</div>';
}

// Render only differences view
function renderDifferences(diff) {
    let html = '';

    if (diff.removed.length > 0) {
        html += '<div class="line" style="margin-bottom: 10px; font-weight: bold; color: var(--danger);">Removed:</div>';
        diff.removed.forEach(item => {
            html += `
                        <div class="line line-removed">
                            <span class="line-number">${item.line}</span>
                            <span class="line-content">${escapeHtml(item.content)}</span>
                        </div>
                    `;
        });
    }

    if (diff.added.length > 0) {
        html += '<div class="line" style="margin: 20px 0 10px; font-weight: bold; color: var(--success);">Added:</div>';
        diff.added.forEach(item => {
            html += `
                        <div class="line line-added">
                            <span class="line-number">${item.line}</span>
                            <span class="line-content">${escapeHtml(item.content)}</span>
                        </div>
                    `;
        });
    }

    differencesContent.innerHTML = html || '<div class="line line-same">No differences found</div>';
}

// Render summary view
function renderSummary(diff) {
    const totalLines = diff.same.length + diff.added.length + diff.removed.length + diff.changed.length;
    const samePercent = totalLines > 0 ? Math.round((diff.same.length / totalLines) * 100) : 0;

    summaryContent.innerHTML = `
    <div style="margin-bottom: 20px;">
        <h3 style="color: var(--primary); margin-bottom: 15px;">Comparison Results</h3>
        <p>Total lines analyzed: <strong>${totalLines}</strong></p>
        <p>Similarity: <strong>${samePercent}%</strong></p>
    </div>

    <div style="margin-bottom: 20px;">
        <h4 style="color: var(--neutral); margin-bottom: 10px;">Breakdown</h4>
        <p>✓ <span style="color: var(--neutral);">${diff.same.length} lines are identical</span></p>
        <p>+ <span style="color: var(--success);">${diff.added.length} lines were added</span></p>
        <p>- <span style="color: var(--danger);">${diff.removed.length} lines were removed</span></p>
        <p>~ <span style="color: var(--warning);">${diff.changed.length} lines were modified</span></p>
    </div>

    ${diff.changed.length > 0 ? `
                <div style="margin-top: 20px;">
                    <h4 style="color: var(--warning); margin-bottom: 10px;">Changed Lines Details</h4>
                    <div style="font-size: 13px; background: var(--hover); padding: 10px; border-radius: 5px;">
                        ${diff.changed.slice(0, 5).map((change, i) => `
                            <p style="margin: 5px 0;">
                                <strong>Line ${change.lineA} → ${change.lineB}:</strong><br>
                                <span style="color: var(--danger);">${escapeHtml(change.contentA.substring(0, 100))}</span><br>
                                <span style="color: var(--success);">${escapeHtml(change.contentB.substring(0, 100))}</span>
                            </p>
                        `).join('')}
                        ${diff.changed.length > 5 ? `<p>... and ${diff.changed.length - 5} more changes</p>` : ''}
                    </div>
                </div>
                ` : ''}
    `;
}

// Utility functions
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Load JSON example
function loadJSONExample() {
    const jsonExample1 = `{
        "transaction": {
        "type": "0200",
    "amount": "100000",
    "currency": "IDR",
    "cardNumber": "411111******1111",
    "merchantId": "MERCH001",
    "terminalId": "TERM001"
  },
    "timestamp": "2023-10-05T14:30:00Z",
    "status": "pending"
}`;

    const jsonExample2 = `{
        "transaction": {
        "type": "0210",
    "amount": "100000",
    "currency": "IDR",
    "cardNumber": "411111******1111",
    "merchantId": "MERCH001",
    "terminalId": "TERM002",
    "responseCode": "00"
  },
    "timestamp": "2023-10-05T14:31:15Z",
    "status": "approved",
    "authorizationCode": "AUTH12345"
}`;

    textA.value = jsonExample1;
    textB.value = jsonExample2;
    compareMode.value = 'json';
    updateStats();
    compareTexts();
}

// Event Listeners
compareBtn.addEventListener('click', compareTexts);

clearBtn.addEventListener('click', () => {
    textA.value = '';
    textB.value = '';
    updateStats();
    summaryCards.style.display = 'none';
    sideBySideLeft.innerHTML = '';
    sideBySideRight.innerHTML = '';
    unifiedContent.innerHTML = '';
    differencesContent.innerHTML = '';
    summaryContent.innerHTML = '<p>Run a comparison to see the summary</p>';
});

exampleBtn.addEventListener('click', loadJSONExample);

swapBtn.addEventListener('click', () => {
    const temp = textA.value;
    textA.value = textB.value;
    textB.value = temp;
    updateStats();
    compareTexts();
});

themeToggle.addEventListener('click', () => {
    document.body.classList.toggle('dark-mode');
    if (document.body.classList.contains('dark-mode')) {
        themeToggle.innerHTML = '<i class="fas fa-sun"></i>';
    } else {
        themeToggle.innerHTML = '<i class="fas fa-moon"></i>';
    }
});

// View tab switching
viewTabs.forEach(tab => {
    tab.addEventListener('click', () => {
        const viewId = tab.getAttribute('data-view');

        // Update active tab
        viewTabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');

        // Show selected view
        resultViews.forEach(view => {
            view.classList.remove('active');
            if (view.id === `${viewId}View`) {
                view.classList.add('active');
            }
        });
    });
});

// Copy buttons
document.getElementById('copySideBySide').addEventListener('click', () => {
    copyToClipboard(sideBySideLeft.textContent + '\n' + sideBySideRight.textContent);
});

document.getElementById('copyUnified').addEventListener('click', () => {
    copyToClipboard(unifiedContent.textContent);
});

document.getElementById('copyDifferences').addEventListener('click', () => {
    copyToClipboard(differencesContent.textContent);
});

document.getElementById('copySummary').addEventListener('click', () => {
    copyToClipboard(summaryContent.textContent);
});

function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        // Show feedback
        const button = event.target.closest('button');
        const originalHTML = button.innerHTML;
        button.innerHTML = '<i class="fas fa-check"></i> Copied!';
        button.style.backgroundColor = 'var(--success)';

        setTimeout(() => {
            button.innerHTML = originalHTML;
            button.style.backgroundColor = '';
        }, 2000);
    });
}
