const express = require('express');
const router = express.Router();
const si = require('systeminformation');
const os = require('os');
const emailQueue = require('../workprocess/queue');

// Get comprehensive system health stats
router.get('/api/system-health', async (req, res) => {
    try {
        // Get all system information in parallel for better performance
        const [
            cpuData,
            memData,
            diskData,
            networkStats,
            processData,
            osInfo,
            currentLoad
        ] = await Promise.all([
            si.cpu(),
            si.mem(),
            si.fsSize(),
            si.networkStats(),
            si.processes(),
            si.osInfo(),
            si.currentLoad()
        ]);

        // Get queue stats
        const queueStats = await getQueueStats();

        // Calculate uptime
        const uptimeSeconds = os.uptime();
        const uptimeFormatted = formatUptime(uptimeSeconds);

        // CPU Information
        const cpuInfo = {
            manufacturer: cpuData.manufacturer,
            brand: cpuData.brand,
            cores: cpuData.cores,
            physicalCores: cpuData.physicalCores,
            speed: cpuData.speed,
            currentLoad: currentLoad.currentLoad.toFixed(2),
            currentLoadUser: currentLoad.currentLoadUser.toFixed(2),
            currentLoadSystem: currentLoad.currentLoadSystem.toFixed(2),
            cpus: currentLoad.cpus.map(cpu => ({
                load: cpu.load.toFixed(2)
            }))
        };

        // Memory Information
        const memInfo = {
            total: memData.total,
            free: memData.free,
            used: memData.used,
            active: memData.active,
            available: memData.available,
            percentUsed: ((memData.active / memData.total) * 100).toFixed(2), // Use active instead of used
            totalGB: (memData.total / 1024 / 1024 / 1024).toFixed(2),
            usedGB: (memData.active / 1024 / 1024 / 1024).toFixed(2), // Use active instead of used
            freeGB: (memData.available / 1024 / 1024 / 1024).toFixed(2) // Use available instead of free
        };

        // Disk Information (primary disk only)
        const primaryDisk = diskData[0] || {};
        const diskInfo = {
            fs: primaryDisk.fs,
            type: primaryDisk.type,
            size: primaryDisk.size,
            used: primaryDisk.used,
            available: primaryDisk.available,
            percentUsed: primaryDisk.use,
            sizeGB: (primaryDisk.size / 1024 / 1024 / 1024).toFixed(2),
            usedGB: (primaryDisk.used / 1024 / 1024 / 1024).toFixed(2),
            availableGB: (primaryDisk.available / 1024 / 1024 / 1024).toFixed(2)
        };

        // Network Information
        const networkInfo = networkStats[0] || {};
        const netInfo = {
            interface: networkInfo.iface,
            rx_sec: networkInfo.rx_sec,
            tx_sec: networkInfo.tx_sec,
            rx_bytes: networkInfo.rx_bytes,
            tx_bytes: networkInfo.tx_bytes,
            rx_mb: (networkInfo.rx_bytes / 1024 / 1024).toFixed(2),
            tx_mb: (networkInfo.tx_bytes / 1024 / 1024).toFixed(2)
        };

        // Process Information
        const procInfo = {
            all: processData.all,
            running: processData.running,
            blocked: processData.blocked,
            sleeping: processData.sleeping
        };

        // OS Information
        const systemInfo = {
            platform: osInfo.platform,
            distro: osInfo.distro,
            release: osInfo.release,
            kernel: osInfo.kernel,
            arch: osInfo.arch,
            hostname: osInfo.hostname,
            uptime: uptimeFormatted,
            uptimeSeconds: uptimeSeconds
        };

        res.json({
            timestamp: new Date().toISOString(),
            cpu: cpuInfo,
            memory: memInfo,
            disk: diskInfo,
            network: netInfo,
            processes: procInfo,
            system: systemInfo,
            queue: queueStats
        });
    } catch (err) {
        console.error('Error fetching system health:', err);
        res.status(500).json({ error: err.message });
    }
});

// Get queue statistics
async function getQueueStats() {
    try {
        const [
            waitingCount,
            activeCount,
            completedCount,
            failedCount,
            delayedCount
        ] = await Promise.all([
            emailQueue.getWaitingCount(),
            emailQueue.getActiveCount(),
            emailQueue.getCompletedCount(),
            emailQueue.getFailedCount(),
            emailQueue.getDelayedCount()
        ]);

        return {
            waiting: waitingCount,
            active: activeCount,
            completed: completedCount,
            failed: failedCount,
            delayed: delayedCount,
            total: waitingCount + activeCount + delayedCount
        };
    } catch (err) {
        console.error('Error fetching queue stats:', err);
        return {
            waiting: 0,
            active: 0,
            completed: 0,
            failed: 0,
            delayed: 0,
            total: 0,
            error: err.message
        };
    }
}

// Format uptime to human readable format
function formatUptime(seconds) {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);

    const parts = [];
    if (days > 0) parts.push(`${days}d`);
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0) parts.push(`${minutes}m`);
    if (secs > 0 || parts.length === 0) parts.push(`${secs}s`);

    return parts.join(' ');
}

module.exports = router;
