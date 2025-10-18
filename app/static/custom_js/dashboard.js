(function ($) {
    const REFRESH_INTERVAL = 60000;
    let chartInstance = null;

    function formatNumber(value) {
        return new Intl.NumberFormat('id-ID').format(value || 0);
    }

    function updateStat(selector, value) {
        const el = document.querySelector(selector);
        if (el) {
            el.textContent = formatNumber(value);
        }
    }

    function renderStats(stats) {
        updateStat('#stat-total-pasien', stats.total_pasien);
        updateStat('#stat-total-anemia', stats.total_anemia);
        updateStat('#stat-total-non-anemia', stats.total_non_anemia);
        if (stats.total_perawat !== null && stats.total_perawat !== undefined) {
            updateStat('#stat-total-perawat', stats.total_perawat);
        }
    }

    function renderChart(trend) {
        const ctx = document.getElementById('chart-tren-anemia');
        if (!ctx || typeof Chart === 'undefined') {
            return;
        }

        const chartData = {
            labels: trend.labels,
            datasets: [
                {
                    type: 'line',
                    label: 'Total Pemeriksaan',
                    data: trend.total,
                    tension: 0.4,
                    fill: true,
                    backgroundColor: 'rgba(99, 102, 241, 0.15)',
                    borderColor: '#6366f1',
                    borderWidth: 3,
                    pointBackgroundColor: '#6366f1',
                    pointHoverRadius: 6,
                },
                {
                    type: 'line',
                    label: 'Kasus Anemia',
                    data: trend.anemia,
                    tension: 0.4,
                    fill: false,
                    borderColor: '#ef4444',
                    borderWidth: 3,
                    pointBackgroundColor: '#ef4444',
                    pointHoverRadius: 6,
                }
            ]
        };

        const chartOptions = {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: true,
                    labels: {
                        color: '#6c757d',
                        usePointStyle: true,
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function (context) {
                            const value = context.parsed.y || 0;
                            return `${context.dataset.label}: ${formatNumber(value)} pasien`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0,
                        stepSize: 1,
                        color: '#6c757d',
                        callback: function (value) {
                            return formatNumber(value);
                        }
                    },
                    grid: {
                        color: 'rgba(108, 117, 125, 0.1)'
                    }
                },
                x: {
                    ticks: {
                        color: '#6c757d'
                    },
                    grid: {
                        display: false
                    }
                }
            }
        };

        if (chartInstance) {
            chartInstance.data = chartData;
            chartInstance.options = chartOptions;
            chartInstance.update();
            return;
        }

        chartInstance = new Chart(ctx.getContext('2d'), {
            type: 'line',
            data: chartData,
            options: chartOptions
        });
    }

    function applyPayload(payload) {
        if (!payload) {
            return;
        }
        if (payload.stats) {
            renderStats(payload.stats);
        }
        if (payload.trend) {
            renderChart(payload.trend);
        }
    }

    function fetchLatest() {
        $.ajax({
            url: '/dashboard/data',
            method: 'GET',
            dataType: 'json'
        }).done(function (response) {
            if (response.status === 'success' && response.data) {
                applyPayload(response.data);
            }
        }).always(function () {
            setTimeout(fetchLatest, REFRESH_INTERVAL);
        });
    }

    $(document).ready(function () {
        applyPayload(window.__DASHBOARD_DATA__);
        setTimeout(fetchLatest, REFRESH_INTERVAL);
    });

})(window.jQuery);
