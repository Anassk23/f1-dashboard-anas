// ============================================================================
// F1 TELEMETRY & ANALYSIS ENGINE - CORE LOGIC
// ============================================================================

// 1. GLOBAL RACING & SIMULATION STATES
let simSpeed = 2; // Default 2x multiplier
let raceFlag = 'GREEN'; // GREEN, YELLOW, VSC, SC, RED
let globalLap = 14;
let totalLaps = 52;
let rainProbability = 12;
let trackTemp = 42.8;
let airTemp = 28.4;
let lastLogTime = 0;
let animationFrameId = null;
let currentSafetyCarProgress = 0; // Position of the Safety Car
let selectedDriverId = 'VER'; // Default selected driver
let weatherState = 'DRY'; // DRY, DAMP, WET

// Weather cycle settings
let weatherTick = 0;

// Event Log history
const maxLogs = 50;
const logHistory = [];

// ============================================================================
// LIVE F1 DATA STATE VARIABLES & DRIVERS REFERENCE DB
// ============================================================================
let dataSource = 'SIM'; // 'SIM' or 'LIVE'
let simulatorDriversBackup = [];
let liveSessionKey = null;
let liveTelemetryBuffer = [];
let liveLocationBuffer = [];
let liveTrackPointsScaled = [];
let liveLapStartDate = null;
let liveLapEndDate = null;
let liveTimeOffset = 0; // ms offset from lap start
let isLiveLoading = false;

const F1_DRIVERS_DB = {
    'VER': { name: 'Max Verstappen', team: 'RED BULL RACING', color: '#0c2040', textLight: '#00e5ff', number: 33 },
    'NOR': { name: 'Lando Norris', team: 'MCLAREN', color: '#ff8700', textLight: '#ff8700', number: 4 },
    'LEC': { name: 'Charles Leclerc', team: 'FERRARI', color: '#e80020', textLight: '#e80020', number: 16 },
    'HAM': { name: 'Lewis Hamilton', team: 'FERRARI', color: '#e80020', textLight: '#ffb3b3', number: 44 },
    'PIA': { name: 'Oscar Piastri', team: 'MCLAREN', color: '#ff8700', textLight: '#ffe6cc', number: 81 },
    'RUS': { name: 'George Russell', team: 'MERCEDES', color: '#00a19b', textLight: '#00e5ff', number: 63 },
    'ALO': { name: 'Fernando Alonso', team: 'ASTON MARTIN', color: '#00594f', textLight: '#00ffc4', number: 14 },
    'SAI': { name: 'Carlos Sainz', team: 'WILLIAMS', color: '#005aff', textLight: '#99b3ff', number: 55 },
    'ANT': { name: 'Kimi Antonelli', team: 'MERCEDES', color: '#00a19b', textLight: '#e6ffff', number: 12 },
    'ALB': { name: 'Alex Albon', team: 'WILLIAMS', color: '#005aff', textLight: '#99b3ff', number: 23 },
    'TSU': { name: 'Yuki Tsunoda', team: 'RB', color: '#0325ff', textLight: '#b3c6ff', number: 22 },
    'GAS': { name: 'Pierre Gasly', team: 'ALPINE', color: '#0090ff', textLight: '#80c8ff', number: 10 },
    'HUL': { name: 'Nico Hulkenberg', team: 'SAUBER', color: '#52ff00', textLight: '#adff80', number: 27 },
    'OCO': { name: 'Esteban Ocon', team: 'HAAS', color: '#787878', textLight: '#cccccc', number: 31 },
    'STR': { name: 'Lance Stroll', team: 'ASTON MARTIN', color: '#00594f', textLight: '#00ffc4', number: 18 },
    'MAG': { name: 'Kevin Magnussen', team: 'HAAS', color: '#787878', textLight: '#cccccc', number: 20 },
    'BEA': { name: 'Oliver Bearman', team: 'HAAS', color: '#787878', textLight: '#ffffff', number: 87 },
    'RIC': { name: 'Daniel Ricciardo', team: 'RB', color: '#0325ff', textLight: '#b3c6ff', number: 3 },
    'BOT': { name: 'Valtteri Bottas', team: 'SAUBER', color: '#52ff00', textLight: '#adff80', number: 77 },
    'ZHO': { name: 'Zhou Guanyu', team: 'SAUBER', color: '#52ff00', textLight: '#adff80', number: 24 },
    'PER': { name: 'Sergio Perez', team: 'RED BULL RACING', color: '#0c2040', textLight: '#00e5ff', number: 11 },
    'COL': { name: 'Franco Colapinto', team: 'WILLIAMS', color: '#005aff', textLight: '#99b3ff', number: 43 },
    'LAW': { name: 'Liam Lawson', team: 'RB', color: '#0325ff', textLight: '#b3c6ff', number: 30 },
    'BOR': { name: 'Gabriel Bortoleto', team: 'SAUBER', color: '#52ff00', textLight: '#adff80', number: 5 },
    'HAD': { name: 'Isack Hadjar', team: 'RED BULL RACING', color: '#0c2040', textLight: '#00e5ff', number: 6 },
    'LIN': { name: 'Arvid Lindblad', team: 'RB', color: '#0325ff', textLight: '#b3c6ff', number: 41 }
};

// 2. DEFINE THE CIRCUIT: SILVERSTONE-INSPIRED CLOSED SPLINE
// We pre-calculate a smooth closed loop curve (100 points) to represent the track layout.
const trackPoints = [];
const numTrackPoints = 120;

function initializeTrackSpline() {
    // Generate a beautiful, complex racing circuit curve
    // We use a combination of primary oval math and multiple harmonics to add straights, chicanes, hairpins and sweepers
    const centerX = 350;
    const centerY = 240;
    
    for (let i = 0; i < numTrackPoints; i++) {
        const angle = (i / numTrackPoints) * Math.PI * 2;
        
        // Base radii
        let rX = 260;
        let rY = 160;
        
        // Adding mathematical perturbations to model real-world curves
        // Silverstone-like elements:
        // 1. Copse Turn (high speed curve)
        // 2. Becketts complex (chicane wave)
        // 3. Hangar Straight (flat flat)
        // 4. Vale/Club technical section
        let radiusModifier = 1.0;
        
        if (angle > 0 && angle < Math.PI * 0.4) {
            // Sector 1 sweeping curves
            radiusModifier += 0.08 * Math.sin(angle * 6);
        } else if (angle >= Math.PI * 0.4 && angle < Math.PI * 0.8) {
            // Becketts Chicane (high frequency wavy curves)
            radiusModifier -= 0.12 * Math.cos((angle - Math.PI * 0.4) * 8);
        } else if (angle >= Math.PI * 0.8 && angle < Math.PI * 1.2) {
            // Hangar Straight (flatten out the curve)
            radiusModifier += 0.05 * Math.sin((angle - Math.PI * 0.8) * 2);
        } else if (angle >= Math.PI * 1.2 && angle < Math.PI * 1.7) {
            // Technical Vale/Club loop (tight hairpin & wide curve)
            radiusModifier -= 0.15 * Math.sin((angle - Math.PI * 1.2) * 3);
        } else {
            // Start Finish straight section
            radiusModifier += 0.02 * Math.sin(angle * 2);
        }
        
        // Final coordinate math
        // Rotate the track slightly for better orientation
        const rotatedAngle = angle + 0.15;
        const x = centerX + rX * radiusModifier * Math.cos(rotatedAngle);
        const y = centerY + rY * radiusModifier * Math.sin(rotatedAngle);
        
        // Sector definition:
        // Sector 1: 0% to 33%
        // Sector 2: 33% to 66%
        // Sector 3: 66% to 100%
        const progress = i / numTrackPoints;
        let sector = 1;
        if (progress >= 0.33 && progress < 0.66) sector = 2;
        else if (progress >= 0.66) sector = 3;
        
        // Speed profile at each point (what is the maximum racing line speed here?)
        let targetSpeed = 310; // default high speed straight
        
        if (progress > 0.18 && progress < 0.28) {
            targetSpeed = 110; // Turn 3-4 Chicane
        } else if (progress >= 0.45 && progress < 0.58) {
            targetSpeed = 90; // Turn 6-7 Becketts chicane
        } else if (progress >= 0.72 && progress < 0.82) {
            targetSpeed = 75; // Turn 11 Vale slow corner
        } else if (progress >= 0.82 && progress < 0.90) {
            targetSpeed = 190; // Turn 12 Club curves
        } else if (progress >= 0.94 || progress < 0.08) {
            targetSpeed = 320; // DRS Main Straight
        } else if (progress >= 0.28 && progress < 0.42) {
            targetSpeed = 300; // DRS Wellington Straight
        } else {
            targetSpeed = 220; // Medium speed sweepers
        }
        
        trackPoints.push({ x, y, sector, targetSpeed });
    }
}

// DRS zones ranges
const drsZones = [
    { start: 0.94, end: 1.0 },
    { start: 0.0, end: 0.08 },
    { start: 0.28, end: 0.42 }
];

// Helper to check if progress is in a DRS zone
function isInDRSZone(progress) {
    return drsZones.some(zone => {
        if (zone.start <= zone.end) {
            return progress >= zone.start && progress <= zone.end;
        } else {
            return progress >= zone.start || progress <= zone.end;
        }
    });
}

// 3. DRIVER DATABASE
const drivers = [
    { id: 'VER', number: 1, name: 'Max Verstappen', team: 'RED BULL RACING', color: '#0c2040', textLight: '#00e5ff', speedBias: 1.012, progress: 0.85, lap: 13, pitstops: 1, lastLapTime: '1:31.424', bestLapTime: '1:30.842', tyre: 'M', tyreWear: 28.5, ers: 82, fuel: 24.8, status: 'TRACK', sectorTimes: { s1: 28.4, s2: 36.2, s3: 26.2 } },
    { id: 'NOR', number: 4, name: 'Lando Norris', team: 'MCLAREN', color: '#ff8700', textLight: '#ff8700', speedBias: 1.010, progress: 0.81, lap: 13, pitstops: 1, lastLapTime: '1:31.621', bestLapTime: '1:31.020', tyre: 'M', tyreWear: 26.1, ers: 74, fuel: 24.2, status: 'TRACK', sectorTimes: { s1: 28.5, s2: 36.3, s3: 26.2 } },
    { id: 'LEC', number: 16, name: 'Charles Leclerc', team: 'FERRARI', color: '#e80020', textLight: '#e80020', speedBias: 1.008, progress: 0.77, lap: 13, pitstops: 1, lastLapTime: '1:31.902', bestLapTime: '1:31.250', tyre: 'M', tyreWear: 31.0, ers: 68, fuel: 25.1, status: 'TRACK', sectorTimes: { s1: 28.6, s2: 36.5, s3: 26.3 } },
    { id: 'HAM', number: 44, name: 'Lewis Hamilton', team: 'FERRARI', color: '#e80020', textLight: '#ffb3b3', speedBias: 1.006, progress: 0.73, lap: 13, pitstops: 1, lastLapTime: '1:32.110', bestLapTime: '1:31.442', tyre: 'H', tyreWear: 18.2, ers: 91, fuel: 26.0, status: 'TRACK', sectorTimes: { s1: 28.7, s2: 36.7, s3: 26.4 } },
    { id: 'PIA', number: 81, name: 'Oscar Piastri', team: 'MCLAREN', color: '#ff8700', textLight: '#ffe6cc', speedBias: 1.005, progress: 0.70, lap: 13, pitstops: 1, lastLapTime: '1:32.080', bestLapTime: '1:31.512', tyre: 'M', tyreWear: 29.4, ers: 79, fuel: 23.9, status: 'TRACK', sectorTimes: { s1: 28.7, s2: 36.6, s3: 26.5 } },
    { id: 'RUS', number: 63, name: 'George Russell', team: 'MERCEDES', color: '#00a19b', textLight: '#00e5ff', speedBias: 1.004, progress: 0.65, lap: 13, pitstops: 1, lastLapTime: '1:32.334', bestLapTime: '1:31.621', tyre: 'M', tyreWear: 33.5, ers: 54, fuel: 24.5, status: 'TRACK', sectorTimes: { s1: 28.8, s2: 36.8, s3: 26.6 } },
    { id: 'ALO', number: 14, name: 'Fernando Alonso', team: 'ASTON MARTIN', color: '#00594f', textLight: '#00ffc4', speedBias: 1.001, progress: 0.61, lap: 13, pitstops: 1, lastLapTime: '1:32.551', bestLapTime: '1:31.902', tyre: 'H', tyreWear: 15.4, ers: 88, fuel: 25.4, status: 'TRACK', sectorTimes: { s1: 28.9, s2: 37.0, s3: 26.6 } },
    { id: 'SAI', number: 55, name: 'Carlos Sainz', team: 'WILLIAMS', color: '#005aff', textLight: '#99b3ff', speedBias: 1.000, progress: 0.58, lap: 13, pitstops: 1, lastLapTime: '1:32.610', bestLapTime: '1:32.004', tyre: 'M', tyreWear: 32.2, ers: 62, fuel: 24.3, status: 'TRACK', sectorTimes: { s1: 28.9, s2: 37.1, s3: 26.7 } },
    { id: 'ANT', number: 12, name: 'Kimi Antonelli', team: 'MERCEDES', color: '#00a19b', textLight: '#e6ffff', speedBias: 1.002, progress: 0.54, lap: 13, pitstops: 1, lastLapTime: '1:32.482', bestLapTime: '1:31.810', tyre: 'M', tyreWear: 35.1, ers: 48, fuel: 24.6, status: 'TRACK', sectorTimes: { s1: 28.8, s2: 36.9, s3: 26.6 } },
    { id: 'ALB', number: 23, name: 'Alex Albon', team: 'WILLIAMS', color: '#005aff', textLight: '#99b3ff', speedBias: 0.996, progress: 0.50, lap: 13, pitstops: 1, lastLapTime: '1:32.902', bestLapTime: '1:32.240', tyre: 'M', tyreWear: 29.8, ers: 70, fuel: 23.8, status: 'TRACK', sectorTimes: { s1: 29.1, s2: 37.2, s3: 26.8 } },
    { id: 'TSU', number: 22, name: 'Yuki Tsunoda', team: 'RB', color: '#0325ff', textLight: '#b3c6ff', speedBias: 0.995, progress: 0.46, lap: 13, pitstops: 1, lastLapTime: '1:33.104', bestLapTime: '1:32.414', tyre: 'M', tyreWear: 34.0, ers: 59, fuel: 23.5, status: 'TRACK', sectorTimes: { s1: 29.2, s2: 37.3, s3: 26.9 } },
    { id: 'GAS', number: 10, name: 'Pierre Gasly', team: 'ALPINE', color: '#0090ff', textLight: '#80c8ff', speedBias: 0.994, progress: 0.42, lap: 13, pitstops: 1, lastLapTime: '1:33.220', bestLapTime: '1:32.551', tyre: 'M', tyreWear: 30.6, ers: 64, fuel: 25.0, status: 'TRACK', sectorTimes: { s1: 29.3, s2: 37.4, s3: 26.9 } },
    { id: 'HUL', number: 27, name: 'Nico Hulkenberg', team: 'SAUBER', color: '#52ff00', textLight: '#adff80', speedBias: 0.993, progress: 0.38, lap: 13, pitstops: 1, lastLapTime: '1:33.402', bestLapTime: '1:32.610', tyre: 'H', tyreWear: 12.8, ers: 93, fuel: 26.2, status: 'TRACK', sectorTimes: { s1: 29.3, s2: 37.5, s3: 27.0 } },
    { id: 'OCO', number: 31, name: 'Esteban Ocon', team: 'HAAS', color: '#787878', textLight: '#cccccc', speedBias: 0.992, progress: 0.35, lap: 13, pitstops: 1, lastLapTime: '1:33.512', bestLapTime: '1:32.704', tyre: 'M', tyreWear: 33.1, ers: 58, fuel: 24.1, status: 'TRACK', sectorTimes: { s1: 29.4, s2: 37.6, s3: 27.0 } },
    { id: 'STR', number: 18, name: 'Lance Stroll', team: 'ASTON MARTIN', color: '#00594f', textLight: '#00ffc4', speedBias: 0.990, progress: 0.31, lap: 13, pitstops: 1, lastLapTime: '1:33.801', bestLapTime: '1:32.902', tyre: 'M', tyreWear: 36.2, ers: 49, fuel: 24.9, status: 'TRACK', sectorTimes: { s1: 29.5, s2: 37.8, s3: 27.1 } },
    { id: 'MAG', number: 20, name: 'Kevin Magnussen', team: 'HAAS', color: '#787878', textLight: '#cccccc', speedBias: 0.988, progress: 0.27, lap: 13, pitstops: 1, lastLapTime: '1:33.910', bestLapTime: '1:33.110', tyre: 'M', tyreWear: 32.5, ers: 67, fuel: 23.7, status: 'TRACK', sectorTimes: { s1: 29.6, s2: 37.9, s3: 27.1 } },
    { id: 'BEA', number: 87, name: 'Oliver Bearman', team: 'HAAS', color: '#787878', textLight: '#ffffff', speedBias: 0.991, progress: 0.24, lap: 13, pitstops: 1, lastLapTime: '1:33.702', bestLapTime: '1:32.842', tyre: 'M', tyreWear: 34.2, ers: 56, fuel: 23.9, status: 'TRACK', sectorTimes: { s1: 29.5, s2: 37.7, s3: 27.0 } },
    { id: 'RIC', number: 3, name: 'Daniel Ricciardo', team: 'RB', color: '#0325ff', textLight: '#b3c6ff', speedBias: 0.989, progress: 0.20, lap: 13, pitstops: 1, lastLapTime: '1:34.120', bestLapTime: '1:33.220', tyre: 'H', tyreWear: 14.1, ers: 85, fuel: 25.8, status: 'TRACK', sectorTimes: { s1: 29.7, s2: 38.0, s3: 27.2 } },
    { id: 'BOT', number: 77, name: 'Valtteri Bottas', team: 'SAUBER', color: '#52ff00', textLight: '#adff80', speedBias: 0.987, progress: 0.16, lap: 13, pitstops: 1, lastLapTime: '1:34.341', bestLapTime: '1:33.402', tyre: 'M', tyreWear: 37.8, ers: 41, fuel: 24.0, status: 'TRACK', sectorTimes: { s1: 29.8, s2: 38.2, s3: 27.3 } },
    { id: 'ZHO', number: 24, name: 'Zhou Guanyu', team: 'SAUBER', color: '#52ff00', textLight: '#adff80', speedBias: 0.985, progress: 0.12, lap: 13, pitstops: 1, lastLapTime: '1:34.610', bestLapTime: '1:33.604', tyre: 'M', tyreWear: 39.0, ers: 35, fuel: 24.2, status: 'TRACK', sectorTimes: { s1: 29.9, s2: 38.4, s3: 27.4 } }
];

// Telemetry state simulation variables for active driver
let currentSpeed = 0;
let currentRPM = 0;
let currentGear = 1;
let currentThrottle = 0;
let currentBrake = 0;
const speedHistory = Array(45).fill(0); // For the telemetry line chart
const throttleHistory = Array(45).fill(0);
const brakeHistory = Array(45).fill(0);

// Constructor data
const constructors = {
    'RED BULL RACING': { points: 284, color: '#0c2040' },
    'MCLAREN': { points: 268, color: '#ff8700' },
    'FERRARI': { points: 242, color: '#e80020' },
    'MERCEDES': { points: 184, color: '#00a19b' },
    'ASTON MARTIN': { points: 74, color: '#00594f' },
    'WILLIAMS': { points: 28, color: '#005aff' },
    'ALPINE': { points: 18, color: '#0090ff' },
    'HAAS': { points: 14, color: '#787878' },
    'RB': { points: 12, color: '#0325ff' },
    'SAUBER': { points: 4, color: '#52ff00' }
};

// High-DPI Resolution scaling setup
function setupHighDPI(canvasId, logicalWidth, logicalHeight) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = logicalWidth * dpr;
    canvas.height = logicalHeight * dpr;
    canvas.style.width = `${logicalWidth}px`;
    canvas.style.height = `${logicalHeight}px`;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
}

// 4. INTERACTION INITIALIZATION AND DOM CACHING
window.addEventListener('load', () => {
    // Backup original simulator drivers
    simulatorDriversBackup = JSON.parse(JSON.stringify(drivers));
    
    initializeTrackSpline();
    setupHighDPI('track-canvas', 700, 500);
    setupHighDPI('telemetry-chart', 300, 150);
    buildConstructorStandings();
    addRaceLog("RACE DIRECTOR", "Green Flag - Session is live at Silverstone.", "GREEN");
    
    // Add click event listeners to leaderboard rows on start
    renderLeaderboard();
    
    // Start main animation loop
    animate();
});

// Build Constructor standings widget
function buildConstructorStandings() {
    const list = document.getElementById('constructor-list');
    list.innerHTML = '';
    
    const sortedTeams = Object.entries(constructors).sort((a, b) => b[1].points - a[1].points);
    
    sortedTeams.forEach(([team, data], idx) => {
        const row = document.createElement('div');
        row.className = 'constructor-row';
        row.innerHTML = `
            <span class="constructor-rank font-mono" style="color: ${data.color}">#${idx+1}</span>
            <span class="constructor-team">${team}</span>
            <span class="constructor-points">${data.points} PTS</span>
        `;
        list.appendChild(row);
    });
}

// 5. THE PHYSICS & TELEMETRY SIMULATOR ENGINE
function getProgressDifference(a, b) {
    let diff = b - a;
    if (diff < 0) diff += 1.0;
    return diff;
}

function simulatePhysics(driver, deltaTime) {
    if (raceFlag === 'RED') {
        driver.speed = 0;
        driver.throttle = 0;
        driver.brake = 100;
        driver.rpm = 0;
        driver.gear = 1;
        return;
    }
    
    // Determine the index of coordinates based on current progress
    const splineIndex = Math.floor(driver.progress * (numTrackPoints - 1));
    const currentPoint = trackPoints[splineIndex] || trackPoints[0];
    
    // Basic baseline target speed of the track point
    let trackTarget = currentPoint.targetSpeed;
    
    // Speed adjustments based on global flags
    if (raceFlag === 'SC') {
        // Group up behind safety car in leaderboard order
        const scSpeed = 120;
        const idx = drivers.indexOf(driver);
        
        if (idx === 0) {
            // Leader follows Safety Car
            const gap = getProgressDifference(driver.progress, currentSafetyCarProgress);
            if (gap > 0.02) {
                trackTarget = 160; // catch up to Safety Car
            } else if (gap < 0.012) {
                trackTarget = 80; // too close, slow down
            } else {
                trackTarget = scSpeed;
            }
        } else {
            // Follow the car ahead
            const ahead = drivers[idx - 1];
            const gap = getProgressDifference(driver.progress, ahead.progress);
            if (gap > 0.015) {
                trackTarget = 160; // catch up to the queue
            } else if (gap < 0.008) {
                trackTarget = 80; // too close, slow down
            } else {
                trackTarget = ahead.speed; // match speed of car ahead
            }
        }
    } else if (raceFlag === 'VSC') {
        // VSC limits speed by exactly 40%
        trackTarget = Math.min(trackTarget, 140);
    } else if (raceFlag === 'YELLOW') {
        // Yellow flag in sector 2 slows down cars in S2
        if (currentPoint.sector === 2) {
            trackTarget = Math.min(trackTarget, 120);
        }
    }
    
    // Apply wet weather tyre speed penalties
    let weatherSpeedFactor = 1.0;
    if (weatherState === 'DAMP') {
        if (driver.tyre === 'S' || driver.tyre === 'M' || driver.tyre === 'H') {
            weatherSpeedFactor = 0.85; // dry tyres lose 15% speed on damp track
            // Chance to lock up or minor slide under braking
            if (driver.brake > 40 && Math.random() < 0.03 * simSpeed * deltaTime) {
                driver.tyreWear = Math.min(100, driver.tyreWear + 2); // damage tyre
                addRaceLog(driver.id, "LOCK-UP - Slid wide on slick tyres on a damp track!", "YELLOW");
            }
        } else if (driver.tyre === 'W') {
            weatherSpeedFactor = 0.95; // wet tyres overheat on damp track
        }
    } else if (weatherState === 'WET') {
        if (driver.tyre === 'S' || driver.tyre === 'M' || driver.tyre === 'H') {
            weatherSpeedFactor = 0.65; // dry tyres lose 35% speed in wet!
            // Significant lock-up and spin hazard
            if (Math.random() < 0.05 * simSpeed * deltaTime) {
                driver.speed = 15; // spin!
                addRaceLog(driver.id, "SPIN - Driver spun out completely due to wet conditions on dry slick tyres!", "YELLOW");
                if (raceFlag === 'GREEN') {
                    setRaceFlag('YELLOW');
                    setTimeout(() => { if (raceFlag === 'YELLOW') setRaceFlag('GREEN'); }, 6000);
                }
            }
        } else if (driver.tyre === 'I') {
            weatherSpeedFactor = 0.90; // intermediates slightly slower in heavy wet
        }
    }
    
    // Apply driver specific bias & wear penalties
    let maxSpeed = trackTarget * driver.speedBias * (1 - (driver.tyreWear / 500)) * weatherSpeedFactor;
    
    if (driver.id === 'SC') {
        maxSpeed = 120; // Safety car cap
    }
    
    // If DRS is active and in DRS zone and flag is Green
    if (isInDRSZone(driver.progress) && raceFlag === 'GREEN' && driver.id !== 'SC') {
        maxSpeed += 15; // DRS speed boost
    }
    
    // If the driver is pitting
    if (driver.status === 'PIT') {
        maxSpeed = 80; // Pit lane speed limiter
    }
    
    // Speed progression towards target
    if (!driver.speed) driver.speed = 220; // default starting speed
    
    const speedDiff = maxSpeed - driver.speed;
    
    if (speedDiff > 2) {
        // Accelerating
        const accelRate = 6.0 * deltaTime * simSpeed;
        driver.speed += speedDiff * accelRate;
        driver.throttle = 100;
        driver.brake = 0;
    } else if (speedDiff < -2) {
        // Braking
        const brakeRate = 12.0 * deltaTime * simSpeed;
        driver.speed += speedDiff * brakeRate;
        driver.throttle = 0;
        driver.brake = Math.min(100, Math.floor(Math.abs(speedDiff) * 3));
    } else {
        // Cruising
        driver.throttle = Math.floor(60 + Math.sin(Date.now() * 0.05) * 10);
        driver.brake = 0;
    }
    
    // Safety caps
    driver.speed = Math.max(0, driver.speed);
    
    // Gear & RPM calculations based on speed
    const sp = driver.speed;
    let gear = 1;
    let rpm = 0;
    
    if (sp < 60) {
        gear = 1;
        rpm = 3000 + (sp / 60) * 8000;
    } else if (sp < 100) {
        gear = 2;
        rpm = 6000 + ((sp - 60) / 40) * 5500;
    } else if (sp < 140) {
        gear = 3;
        rpm = 7000 + ((sp - 100) / 40) * 5000;
    } else if (sp < 185) {
        gear = 4;
        rpm = 7500 + ((sp - 140) / 45) * 4500;
    } else if (sp < 225) {
        gear = 5;
        rpm = 8000 + ((sp - 185) / 40) * 4000;
    } else if (sp < 265) {
        gear = 6;
        rpm = 8000 + ((sp - 225) / 40) * 4000;
    } else if (sp < 300) {
        gear = 7;
        rpm = 8500 + ((sp - 265) / 35) * 3500;
    } else {
        gear = 8;
        rpm = 9000 + ((sp - 300) / 40) * 3000;
    }
    
    driver.gear = gear;
    driver.rpm = Math.floor(Math.min(12500, rpm));
    
    // Tyre wear increase
    if (driver.id !== 'SC') {
        let wearRateFactor = 1.0;
        if (weatherState === 'DAMP' && (driver.tyre === 'S' || driver.tyre === 'M' || driver.tyre === 'H')) {
            wearRateFactor = 1.8;
        } else if (weatherState === 'WET' && (driver.tyre === 'S' || driver.tyre === 'M' || driver.tyre === 'H')) {
            wearRateFactor = 3.5;
        } else if (weatherState === 'DRY' && (driver.tyre === 'I' || driver.tyre === 'W')) {
            wearRateFactor = 4.0; // wet tyres degrade extremely fast on dry track
        }
        
        const wearRate = (driver.tyre === 'S' ? 0.00015 : (driver.tyre === 'M' ? 0.00009 : (driver.tyre === 'H' ? 0.00005 : 0.00008))) * simSpeed * wearRateFactor;
        driver.tyreWear = Math.min(100, driver.tyreWear + wearRate * deltaTime);
        
        // Fuel consumption
        driver.fuel = Math.max(0, driver.fuel - 0.001 * simSpeed * deltaTime);
        
        // ERS state depletion/recharge
        if (driver.throttle === 100 && driver.speed > 220) {
            driver.ers = Math.max(0, driver.ers - 0.08 * simSpeed * deltaTime);
        } else if (driver.brake > 50) {
            driver.ers = Math.min(100, driver.ers + 0.3 * simSpeed * deltaTime);
        } else {
            driver.ers = Math.min(100, driver.ers + 0.01 * simSpeed * deltaTime);
        }
    }
}

// 6. MAIN SIMULATION & ANIMATION LOOP
let lastTime = 0;
function animate(currentTime = 0) {
    if (!lastTime) lastTime = currentTime;
    const deltaTime = Math.min(0.05, (currentTime - lastTime) / 1000); // capped delta to prevent jumps
    lastTime = currentTime;
    
    if (dataSource === 'LIVE') {
        if (!isLiveLoading && liveLapStartDate && liveLapEndDate) {
            // Advance virtual clock
            const lapDurationMs = new Date(liveLapEndDate).getTime() - new Date(liveLapStartDate).getTime();
            if (lapDurationMs > 0) {
                liveTimeOffset += deltaTime * 1000;
                if (liveTimeOffset >= lapDurationMs) {
                    liveTimeOffset = 0; // seamless loop
                    addRaceLog("SYSTEM", "Streaming loop: Lap completed. Restarting lap telemetry.", "WHITE");
                }
            }
            
            // Simulate other drivers moving on the live scaled spline track
            drivers.forEach(d => {
                if (d.id !== selectedDriverId) {
                    // Track length of Montreal is 4361m, Silverstone is 5891m
                    const trackLength = liveSessionKey === 9558 ? 5891 : 4361;
                    const speedKmh = d.speedBias * 230; // base speed
                    const progressIncrement = ((speedKmh * 1000 / 3600) * deltaTime) / trackLength;
                    d.progress = (d.progress + progressIncrement) % 1.0;
                    
                    // Fake some active telemetry data for other drivers to keep tooltip statistics alive
                    d.speed = speedKmh + Math.sin(Date.now() * 0.001 + d.number) * 15;
                    d.gear = Math.floor(6 + Math.sin(Date.now() * 0.002 + d.number) * 2);
                }
            });
            
            // Sort leaderboard by best lap time in LIVE Practice session
            drivers.sort((a, b) => {
                const parseLapTime = (timeStr) => {
                    if (!timeStr || timeStr === '--:--.---') return Infinity;
                    const parts = timeStr.split(':');
                    if (parts.length < 2) return Infinity;
                    const mins = parseFloat(parts[0]);
                    const secs = parseFloat(parts[1]);
                    return mins * 60 + secs;
                };
                return parseLapTime(a.bestLapTime) - parseLapTime(b.bestLapTime);
            });
            
            // Draw the track visualizer canvas
            drawTrackCanvas();
            
            // Update telemetry gauges and line charts
            updateTelemetryUI();
            
            // Render sorted leaderboard rows
            renderLeaderboard();
        }
    } else {
        // Simulate weather cycles and random event updates
        tickEvents(deltaTime);
        
        // Update Safety Car progress if active
        if (raceFlag === 'SC') {
            currentSafetyCarProgress += ((120 * 1000 / 3600) * deltaTime * simSpeed) / 5891;
            if (currentSafetyCarProgress >= 1.0) {
                currentSafetyCarProgress -= 1.0;
            }
        }
        
        // Update car positions on track
        drivers.forEach(driver => {
            if (raceFlag === 'RED') {
                simulatePhysics(driver, deltaTime);
                return;
            }
            
            if (driver.status === 'PIT') {
                if (!driver.pitStopTimer) {
                    driver.pitStopTimer = 3.0;
                    driver.speed = 0;
                    addRaceLog(driver.id, `Entering Pit Lane. Wear was ${Math.floor(driver.tyreWear)}%`, "WHITE");
                }
                
                driver.pitStopTimer -= deltaTime * simSpeed;
                driver.speed = 0;
                driver.throttle = 0;
                driver.brake = 100;
                driver.rpm = 2500;
                
                if (driver.pitStopTimer <= 0) {
                    driver.status = 'TRACK';
                    driver.tyreWear = 0;
                    driver.pitStopTimer = null;
                    driver.pitstops++;
                    
                    if (weatherState === 'WET') {
                        driver.tyre = 'W';
                        addRaceLog(driver.id, `Pit stop complete. Fitted Wet tyres (2.9s).`, "GREEN");
                    } else if (weatherState === 'DAMP') {
                        driver.tyre = 'I';
                        addRaceLog(driver.id, `Pit stop complete. Fitted Intermediate tyres (2.7s).`, "GREEN");
                    } else {
                        const dryTyres = ['S', 'M', 'H'];
                        driver.tyre = dryTyres[Math.floor(Math.random() * dryTyres.length)];
                        addRaceLog(driver.id, `Pit stop complete. Fitted fresh ${driver.tyre === 'S' ? 'Soft' : (driver.tyre === 'M' ? 'Medium' : 'Hard')} tyres (2.5s).`, "GREEN");
                    }
                }
                return;
            }
            
            const trackLengthMeters = 5891;
            const progressIncrement = ((driver.speed * 1000 / 3600) * deltaTime * simSpeed) / trackLengthMeters;
            
            const oldProgress = driver.progress;
            driver.progress += progressIncrement;
            
            const oldIndex = Math.floor(oldProgress * (numTrackPoints - 1));
            const newIndex = Math.floor(driver.progress * (numTrackPoints - 1));
            
            const oldPoint = trackPoints[oldIndex] || trackPoints[0];
            const newPoint = trackPoints[newIndex] || trackPoints[0];
            
            if (oldPoint && newPoint && oldPoint.sector !== newPoint.sector) {
                handleSectorCrossing(driver, newPoint.sector);
            }
            
            if (driver.progress >= 1.0) {
                driver.progress -= 1.0;
                driver.lap++;
                
                let needsPit = false;
                if (weatherState === 'WET' && driver.tyre !== 'W') {
                    needsPit = true;
                } else if (weatherState === 'DAMP' && driver.tyre !== 'I') {
                    needsPit = true;
                } else if (weatherState === 'DRY' && (driver.tyre === 'I' || driver.tyre === 'W')) {
                    needsPit = true;
                } else if (driver.tyreWear > 35 && Math.random() < 0.25) {
                    needsPit = true;
                }
                
                if (needsPit) {
                    driver.status = 'PIT';
                }
                
                const baseSec = 91.5 - (driver.speedBias - 1.0) * 120;
                const deviation = Math.random() * 0.8 - 0.4 + (driver.tyreWear * 0.05);
                const lapSeconds = baseSec + deviation;
                driver.lastLapTime = formatLapTime(lapSeconds);
                
                const bestSec = parseFloat(driver.bestLapTime.split(':')[0]) * 60 + parseFloat(driver.bestLapTime.split(':')[1]);
                if (lapSeconds < bestSec) {
                    driver.bestLapTime = driver.lastLapTime;
                    
                    if (Math.random() < 0.15) {
                        addRaceLog(driver.id, `FASTEST LAP: ${driver.lastLapTime} 🟣`, "PURPLE");
                    } else {
                        addRaceLog(driver.id, `Personal Best Lap: ${driver.lastLapTime} 🟢`, "GREEN");
                    }
                }
            }
            
            simulatePhysics(driver, deltaTime);
        });
        
        sortLeaderboard();
        drawTrackCanvas();
        updateTelemetryUI();
    }
    
    animationFrameId = requestAnimationFrame(animate);
}

// Format seconds into F1 standard lap format MM:SS.xxx
function formatLapTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 1000);
    return `${mins}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;
}

// 7. SECTOR CROSSING ANALYSIS & PB/PURPLE SECTORS
function handleSectorCrossing(driver, sector) {
    // Generate random realistic sector times
    let sectorTime = 0;
    if (sector === 1) sectorTime = 28.0 + Math.random() * 0.6;
    else if (sector === 2) sectorTime = 36.0 + Math.random() * 0.8;
    else sectorTime = 26.0 + Math.random() * 0.5;
    
    driver.sectorTimes[`s${sector}`] = sectorTime;
    
    // Randomly trigger sector notifications
    const p = Math.random();
    if (p < 0.02) {
        addRaceLog(driver.id, `PURPLE SECTOR ${sector} - Record sector speed! 🟣`, "PURPLE");
    } else if (p < 0.06) {
        addRaceLog(driver.id, `Green Sector ${sector} - Personal best. 🟢`, "GREEN");
    }
}

// 8. RACE LEADERBOARD ALGORITHM
function sortLeaderboard() {
    // F1 sorting algorithm:
    // 1st criteria: Highest lap completed
    // 2nd criteria: Highest progress completed on current lap
    drivers.sort((a, b) => {
        const scoreA = a.lap * 10 + a.progress;
        const scoreB = b.lap * 10 + b.progress;
        return scoreB - scoreA;
    });
    
    // Set leader lap to global info
    if (drivers.length > 0) {
        globalLap = drivers[0].lap;
        document.getElementById('global-lap').innerText = `${globalLap}/${totalLaps}`;
    }
}

function renderLeaderboard() {
    const body = document.getElementById('leaderboard-body');
    body.innerHTML = '';
    
    const leaderProgress = drivers[0].lap * 10 + drivers[0].progress;
    
    drivers.forEach((driver, idx) => {
        const tr = document.createElement('tr');
        tr.className = `driver-row ${driver.id === selectedDriverId ? 'selected' : ''}`;
        tr.id = `row-${driver.id}`;
        tr.onclick = () => selectDriver(driver.id);
        
        // Calculate gap
        let gap = 'LAP';
        if (idx === 0) {
            gap = 'LEADER';
        } else {
            const myProgress = driver.lap * 10 + driver.progress;
            const progressGap = leaderProgress - myProgress;
            // Scale progress gap to a time representation
            const secondsGap = progressGap * 92.5; // average lap time scale
            
            if (secondsGap > 60) {
                gap = `+${Math.floor(secondsGap/60)}m ${Math.floor(secondsGap%60)}s`;
            } else {
                gap = `+${secondsGap.toFixed(3)}s`;
            }
        }
        
        // Calculate interval to car ahead
        let interval = '-';
        if (idx > 0) {
            const ahead = drivers[idx - 1];
            const aheadProgress = ahead.lap * 10 + ahead.progress;
            const myProgress = driver.lap * 10 + driver.progress;
            const intGap = (aheadProgress - myProgress) * 92.5;
            interval = `+${intGap.toFixed(3)}s`;
        }
        
        // Tyre class selector
        let tyreClass = 'tyre-medium';
        if (driver.tyre === 'S') tyreClass = 'tyre-soft';
        else if (driver.tyre === 'H') tyreClass = 'tyre-hard';
        else if (driver.tyre === 'I') tyreClass = 'tyre-intermediate';
        else if (driver.tyre === 'W') tyreClass = 'tyre-wet';
        
        tr.innerHTML = `
            <td class="pos-cell text-center" style="border-left: 4px solid ${driver.color}">${idx + 1}</td>
            <td class="driver-cell">
                <span class="driver-code">${driver.id}</span>
                <span class="driver-sub">${driver.name}</span>
            </td>
            <td class="team-cell">${driver.team}</td>
            <td class="gap-cell">${gap}</td>
            <td class="gap-cell">${interval}</td>
            <td class="text-center">
                <span class="tyre-badge ${tyreClass}">${driver.tyre}</span>
            </td>
            <td class="text-center">
                <span class="pit-badge ${driver.status === 'PIT' ? 'pitting' : ''}">${driver.pitstops}</span>
            </td>
            <td class="font-mono">${driver.lastLapTime}</td>
            <td class="font-mono text-green">${driver.bestLapTime}</td>
        `;
        
        body.appendChild(tr);
    });
}

// 9. DYNAMIC EVENT AND WEATHER LOGGING
function tickEvents(deltaTime) {
    weatherTick += deltaTime * simSpeed;
    
    // 1. Slow weather cycle
    if (weatherTick > 30) {
        weatherTick = 0;
        
        // Shift temperature slightly
        trackTemp = parseFloat((40 + Math.sin(Date.now() * 0.0001) * 3).toFixed(1));
        airTemp = parseFloat((27 + Math.sin(Date.now() * 0.00015) * 1.5).toFixed(1));
        
        // Shift rain probability with a bit more variance to see transitions
        if (Math.random() < 0.5) {
            const change = Math.floor(Math.random() * 12 - 5);
            rainProbability = Math.max(0, Math.min(100, rainProbability + change));
        }
        
        document.getElementById('track-temp').innerText = `${trackTemp}°C`;
        document.getElementById('air-temp').innerText = `${airTemp}°C`;
        document.getElementById('rain-prob').innerText = `${rainProbability}%`;
        
        // Cycle weatherState based on rainProbability
        let newWeatherState = 'DRY';
        if (rainProbability >= 65) {
            newWeatherState = 'WET';
        } else if (rainProbability >= 35) {
            newWeatherState = 'DAMP';
        }
        
        if (newWeatherState !== weatherState) {
            weatherState = newWeatherState;
            if (weatherState === 'DRY') {
                addRaceLog("WEATHER", "Track is drying up. Slick tyres are now faster.", "GREEN");
                document.getElementById('rain-prob').className = 'info-value text-blue';
            } else if (weatherState === 'DAMP') {
                addRaceLog("WEATHER", "Light rain falling. Track surface is damp. Intermediates advised.", "YELLOW");
                document.getElementById('rain-prob').className = 'info-value text-yellow';
            } else if (weatherState === 'WET') {
                addRaceLog("WEATHER", "Heavy rain falling! Track surface is wet. Full wet tyres required.", "RED");
                document.getElementById('rain-prob').className = 'info-value text-purple';
            }
        }
    }
    
    // 2. Random race events
    const eventRoll = Math.random();
    if (eventRoll < 0.0035 * simSpeed) {
        triggerRandomRaceEvent();
    }
}

function triggerRandomRaceEvent() {
    const randomDriver = drivers[Math.floor(Math.random() * drivers.length)];
    const roll = Math.random();
    
    if (roll < 0.3) {
        // DRS zone overtaking simulation
        const idx = drivers.indexOf(randomDriver);
        if (idx > 0 && idx < drivers.length - 1) {
            const ahead = drivers[idx - 1];
            // Overtake! Swap positions
            drivers[idx - 1] = randomDriver;
            drivers[idx] = ahead;
            addRaceLog(randomDriver.id, `OVERTAKE - Executed clean DRS pass on ${ahead.id} at Turn 15.`, "GREEN");
        }
    } else if (roll < 0.5) {
        // Yellow flag incident
        if (raceFlag === 'GREEN') {
            setRaceFlag('YELLOW');
            addRaceLog(randomDriver.id, `SPIN - Yellow Flag in Sector 2. Driver recovery in progress.`, "YELLOW");
            
            // Slow down this driver heavily
            randomDriver.speed = 10;
            
            // Clear yellow flag after 8 seconds
            setTimeout(() => {
                if (raceFlag === 'YELLOW') {
                    setRaceFlag('GREEN');
                    addRaceLog("RACE DIRECTOR", "Sector 2 incident cleared. Green Flag.", "GREEN");
                }
            }, 8000);
        }
    } else if (roll < 0.65) {
        // Lock up incident
        addRaceLog(randomDriver.id, `LOCK-UP - Flat spotted tyre entering Turn 18 chicane.`, "WHITE");
        randomDriver.tyreWear = Math.min(100, randomDriver.tyreWear + 12); // damage tyre
    } else if (roll < 0.8) {
        // Radio communications
        const messages = [
            "Tires are starting to go off, box this lap.",
            "ERS deploy is inconsistent, check telemetry.",
            "Gap to Norris is 1.4s, push now.",
            "Unbelievable straight line speed!"
        ];
        addRaceLog(randomDriver.id, `[RADIO] "${messages[Math.floor(Math.random() * messages.length)]}"`, "WHITE");
    } else {
        // Pit entry
        if (randomDriver.status === 'TRACK') {
            randomDriver.status = 'PIT';
        }
    }
}

function addRaceLog(driverCode, message, type = 'WHITE') {
    const container = document.getElementById('logs-container');
    
    // Get timestamp
    const now = new Date();
    const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;
    
    let typeClass = 'log-white';
    if (type === 'GREEN') typeClass = 'log-green';
    else if (type === 'YELLOW') typeClass = 'log-yellow';
    else if (type === 'PURPLE') typeClass = 'log-purple';
    else if (type === 'RED') typeClass = 'log-red';
    
    const entry = document.createElement('div');
    entry.className = 'log-entry';
    entry.innerHTML = `
        <span class="log-timestamp">${timeStr}</span>
        <span class="log-text ${typeClass}"><strong>[${driverCode}]</strong> ${message}</span>
    `;
    
    // Add to DOM and scroll to bottom
    container.appendChild(entry);
    container.scrollTop = container.scrollHeight;
    
    // Manage log history caps
    logHistory.push(entry);
    if (logHistory.length > maxLogs) {
        const oldest = logHistory.shift();
        oldest.remove();
    }
}

// 10. DYNAMIC CANVAS RENDERING - TRACK & CAR VISUALIZER
const hoverState = { x: 0, y: 0, hoveredCar: null };

let liveScaleParams = {
    minX: 0, maxX: 0, minY: 0, maxY: 0,
    scale: 1, offsetX: 0, offsetY: 0
};

function scaleSinglePoint(x, y) {
    const { minX, maxX, minY, maxY, scale, offsetX, offsetY } = liveScaleParams;
    let xScaled = offsetX + (x - minX) * scale;
    let yScaled = offsetY + (maxY - y) * scale;
    return { x: xScaled, y: yScaled };
}

function drawTrackCanvas() {
    const canvas = document.getElementById('track-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    ctx.clearRect(0, 0, 700, 500);
    
    // 1. Draw glowing grid backdrop (changed to charcoal/earth tone to look elegant on beige!)
    ctx.strokeStyle = 'rgba(26, 24, 22, 0.04)';
    ctx.lineWidth = 1;
    const gridSize = 40;
    for (let x = 0; x < 700; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 500);
        ctx.stroke();
    }
    for (let y = 0; y < 500; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(700, y);
        ctx.stroke();
    }
    
    // 2. Draw Track Spline Layout
    const activeTrackPoints = (dataSource === 'LIVE' && liveTrackPointsScaled.length > 0) ? liveTrackPointsScaled : trackPoints;
    if (activeTrackPoints.length === 0) return;
    
    // Base outline (thick dark asphalt look)
    ctx.strokeStyle = 'rgba(38, 36, 33, 0.9)';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    
    ctx.beginPath();
    ctx.moveTo(activeTrackPoints[0].x, activeTrackPoints[0].y);
    for (let i = 1; i < activeTrackPoints.length; i++) {
        ctx.lineTo(activeTrackPoints[i].x, activeTrackPoints[i].y);
    }
    ctx.closePath();
    ctx.stroke();
    
    // Inner track racing line glow based on active sectors
    activeTrackPoints.forEach((point, idx) => {
        const nextPoint = activeTrackPoints[(idx + 1) % activeTrackPoints.length];
        
        ctx.beginPath();
        ctx.moveTo(point.x, point.y);
        ctx.lineTo(nextPoint.x, nextPoint.y);
        
        if (point.sector === 1) {
            ctx.strokeStyle = 'rgba(161, 0, 201, 0.65)'; // Purple sector 1
        } else if (point.sector === 2) {
            ctx.strokeStyle = 'rgba(0, 150, 57, 0.65)'; // Green sector 2
        } else {
            ctx.strokeStyle = 'rgba(204, 160, 0, 0.65)'; // Gold sector 3
        }
        
        ctx.lineWidth = 6;
        ctx.stroke();
    });
    
    // Draw Start/Finish Line
    const startPoint = activeTrackPoints[0];
    const secondPoint = activeTrackPoints[1];
    const dx = secondPoint.x - startPoint.x;
    const dy = secondPoint.y - startPoint.y;
    const angle = Math.atan2(dy, dx) + Math.PI / 2;
    
    ctx.save();
    ctx.translate(startPoint.x, startPoint.y);
    ctx.rotate(angle);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(8, 0);
    ctx.stroke();
    ctx.restore();
    
    // 3. Render DRS Zones (Silverstone specific, only shown in SIM mode)
    if (dataSource === 'SIM') {
        drsZones.forEach(zone => {
            ctx.beginPath();
            const startIdx = Math.floor(zone.start * (numTrackPoints - 1));
            const endIdx = Math.floor(zone.end * (numTrackPoints - 1));
            
            ctx.strokeStyle = 'rgba(0, 229, 255, 0.8)'; // Neon Cyan for DRS
            ctx.lineWidth = 3;
            
            const pt = trackPoints[startIdx];
            ctx.moveTo(pt.x, pt.y);
            
            let curr = startIdx;
            while (curr !== endIdx) {
                curr = (curr + 1) % numTrackPoints;
                const p = trackPoints[curr];
                ctx.lineTo(p.x, p.y);
            }
            ctx.stroke();
        });
    }

    // 4. Render All Cars
    let activeHoveredCar = null;
    
    drivers.forEach(driver => {
        let carX, carY;
        let activeSect = 1;
        const numPoints = activeTrackPoints.length;
        
        if (dataSource === 'LIVE' && driver.id === selectedDriverId && liveLocationBuffer.length > 0) {
            // Get exact scaled GPS location from buffer
            const targetTimeMs = new Date(liveLapStartDate).getTime() + liveTimeOffset;
            const closestLoc = getClosestEntry(liveLocationBuffer, targetTimeMs);
            if (closestLoc) {
                const scaled = scaleSinglePoint(closestLoc.x, closestLoc.y);
                carX = scaled.x;
                carY = scaled.y;
                
                // Determine sector from closest coordinate in trackPoints scaled
                const closestTrackPt = getClosestEntry(liveTrackPointsScaled, closestLoc.timeMs);
                activeSect = closestTrackPt ? closestTrackPt.sector : 1;
            } else {
                carX = 350;
                carY = 250;
            }
        } else {
            // Linear interpolation for smooth coordinate movements along spline
            const floatIdx = driver.progress * (numPoints - 1);
            const idx = Math.floor(floatIdx);
            const nextIdx = (idx + 1) % numPoints;
            const ratio = floatIdx - idx;
            
            const p1 = activeTrackPoints[idx] || activeTrackPoints[0];
            const p2 = activeTrackPoints[nextIdx] || activeTrackPoints[0];
            
            carX = p1.x + (p2.x - p1.x) * ratio;
            carY = p1.y + (p2.y - p1.y) * ratio;
            activeSect = p1.sector;
        }
        
        // Check hover proximity
        const dist = Math.hypot(hoverState.x - carX, hoverState.y - carY);
        const isHovered = dist < 8;
        if (isHovered) {
            activeHoveredCar = driver;
        }
        
        const isSelected = driver.id === selectedDriverId;
        
        // Drawing outer pulsing ring if selected
        if (isSelected) {
            ctx.beginPath();
            ctx.arc(carX, carY, 11 + Math.sin(Date.now() * 0.015) * 3, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(255, 24, 1, 0.4)';
            ctx.lineWidth = 1.5;
            ctx.stroke();
        }
        
        // Draw Car Dot
        ctx.beginPath();
        ctx.arc(carX, carY, isSelected || isHovered ? 6 : 5, 0, Math.PI * 2);
        ctx.fillStyle = driver.color;
        ctx.shadowColor = driver.textLight;
        ctx.shadowBlur = isSelected ? 8 : 4;
        ctx.fill();
        ctx.shadowBlur = 0; // reset
        
        // Contrast border ring
        ctx.beginPath();
        ctx.arc(carX, carY, isSelected || isHovered ? 6 : 5, 0, Math.PI * 2);
        ctx.strokeStyle = isSelected ? '#ffffff' : 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 1;
        ctx.stroke();
        
        // Render Driver Code Label
        ctx.fillStyle = isSelected ? '#1a1816' : 'rgba(38, 36, 33, 0.75)';
        ctx.font = isSelected ? 'bold 10.5px Outfit' : '8.5px Outfit';
        ctx.fillText(driver.id, carX + 8, carY - 6);
    });
    
    // 5. Draw Safety Car if active (Silverstone only)
    if (dataSource === 'SIM' && raceFlag === 'SC') {
        const floatIdx = currentSafetyCarProgress * (numTrackPoints - 1);
        const idx = Math.floor(floatIdx);
        const nextIdx = (idx + 1) % numTrackPoints;
        const ratio = floatIdx - idx;
        const p1 = trackPoints[idx] || trackPoints[0];
        const p2 = trackPoints[nextIdx] || trackPoints[0];
        const scX = p1.x + (p2.x - p1.x) * ratio;
        const scY = p1.y + (p2.y - p1.y) * ratio;
        
        ctx.beginPath();
        ctx.arc(scX, scY, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#ffea00';
        ctx.fill();
        
        ctx.beginPath();
        ctx.arc(scX, scY, 6, 0, Math.PI * 2);
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1;
        ctx.stroke();
        
        ctx.fillStyle = '#262421';
        ctx.font = 'bold 9px Outfit';
        ctx.fillText("SAFETY CAR", scX + 8, scY + 12);
    }
    
    // Render dynamic rain elements
    if (weatherState === 'DAMP' || weatherState === 'WET') {
        const rainDensity = weatherState === 'WET' ? 45 : 15;
        ctx.strokeStyle = weatherState === 'WET' ? 'rgba(156, 172, 255, 0.4)' : 'rgba(156, 172, 255, 0.18)';
        ctx.lineWidth = 1;
        for (let i = 0; i < rainDensity; i++) {
            const rx = Math.random() * 700;
            const ry = Math.random() * 500;
            const len = Math.random() * 15 + 5;
            ctx.beginPath();
            ctx.moveTo(rx, ry);
            ctx.lineTo(rx - len * 0.2, ry + len);
            ctx.stroke();
        }
    }
    
    // Manage hover tooltip positioning
    const tooltip = document.getElementById('canvas-tooltip');
    if (activeHoveredCar) {
        hoverState.hoveredCar = activeHoveredCar;
        tooltip.style.display = 'block';
        tooltip.style.left = `${hoverState.x + 15}px`;
        tooltip.style.top = `${hoverState.y - 20}px`;
        
        document.getElementById('tooltip-driver').innerText = activeHoveredCar.id;
        document.getElementById('tooltip-driver').style.color = activeHoveredCar.textLight;
        document.getElementById('tooltip-team').innerText = activeHoveredCar.team;
        document.getElementById('tooltip-speed').innerText = `${Math.floor(activeHoveredCar.speed)} km/h`;
        document.getElementById('tooltip-gear').innerText = activeHoveredCar.gear;
        
        let hoverSect = 1;
        if (dataSource === 'LIVE' && activeHoveredCar.id === selectedDriverId && liveLocationBuffer.length > 0) {
            const targetTimeMs = new Date(liveLapStartDate).getTime() + liveTimeOffset;
            const closestLoc = getClosestEntry(liveLocationBuffer, targetTimeMs);
            if (closestLoc) {
                const closestTrackPt = getClosestEntry(liveTrackPointsScaled, closestLoc.timeMs);
                hoverSect = closestTrackPt ? closestTrackPt.sector : 1;
            }
        } else {
            const splineIndex = Math.min(activeTrackPoints.length - 1, Math.max(0, Math.floor(activeHoveredCar.progress * (activeTrackPoints.length - 1))));
            hoverSect = activeTrackPoints[splineIndex]?.sector || 1;
        }
        document.getElementById('tooltip-sector').innerText = `Sector ${hoverSect}`;
    } else {
        tooltip.style.display = 'none';
        hoverState.hoveredCar = null;
    }
}

// Hover event listeners on the track visualizer canvas
const canvas = document.getElementById('track-canvas');
canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    // Scale matching coordinate offsets to the 700x500 logical space
    hoverState.x = (e.clientX - rect.left) * (700 / rect.width);
    hoverState.y = (e.clientY - rect.top) * (500 / rect.height);
});

canvas.addEventListener('mouseleave', () => {
    document.getElementById('canvas-tooltip').style.display = 'none';
});

// Click event on canvas to select hovered driver
canvas.addEventListener('click', () => {
    if (hoverState.hoveredCar) {
        selectDriver(hoverState.hoveredCar.id);
    }
});

// 11. ACTIVE DRIVER TELEMETRY DASHBOARD ENGINE
function selectDriver(driverId) {
    selectedDriverId = driverId;
    renderLeaderboard();
    
    // Reset speed charts on driver switch
    speedHistory.fill(0);
    throttleHistory.fill(0);
    brakeHistory.fill(0);
    
    const driver = drivers.find(d => d.id === selectedDriverId);
    if (driver) {
        addRaceLog("TELEMETRY", `Switched telemetry monitoring focus to [${driver.id}] ${driver.name}.`, "WHITE");
        
        if (dataSource === 'LIVE') {
            loadLiveTelemetryForDriver(driverId);
        }
    }
}

function updateTelemetryUI() {
    const driver = drivers.find(d => d.id === selectedDriverId);
    if (!driver) return;
    
    if (dataSource === 'LIVE' && liveTelemetryBuffer.length > 0) {
        const targetTimeMs = new Date(liveLapStartDate).getTime() + liveTimeOffset;
        const entry = getClosestEntry(liveTelemetryBuffer, targetTimeMs);
        if (entry) {
            driver.speed = entry.speed;
            driver.rpm = entry.rpm;
            driver.gear = entry.n_gear;
            driver.throttle = entry.throttle;
            driver.brake = entry.brake;
        }
    }
    
    const idx = drivers.indexOf(driver);
    
    // 1. Top bar & identity
    document.getElementById('telemetry-driver-badge').innerText = `P${idx + 1}`;
    document.getElementById('tel-driver-number').innerText = driver.number;
    document.getElementById('tel-driver-name').innerText = driver.name;
    document.getElementById('tel-driver-team').innerText = driver.team;
    
    // Tyre Badge styling
    const circle = document.getElementById('tel-tyre-circle');
    circle.innerText = driver.tyre;
    circle.className = 'tyre-circle';
    if (driver.tyre === 'S') circle.style.background = '#f44336';
    else if (driver.tyre === 'M') circle.style.background = '#ffeb3b';
    else if (driver.tyre === 'H') circle.style.background = '#eceff1';
    else if (driver.tyre === 'I') circle.style.background = '#4caf50';
    else circle.style.background = '#2196f3';
    
    document.getElementById('tel-tyre-wear').innerText = `${Math.floor(driver.tyreWear)}% Wear`;
    
    // 2. Dials
    document.getElementById('tel-gear').innerText = driver.gear;
    document.getElementById('tel-rpm').innerText = driver.rpm.toLocaleString();
    
    // Update Rev Lights Bar
    const rpmPercentage = (driver.rpm - 3000) / (12500 - 3000);
    const rpmLights = document.querySelectorAll('.rpm-light');
    const numActiveLights = Math.floor(rpmPercentage * rpmLights.length);
    
    rpmLights.forEach((light, i) => {
        if (i < numActiveLights) {
            light.classList.add('active');
        } else {
            light.classList.remove('active');
        }
    });
    
    // Speed dial
    document.getElementById('tel-speed').innerText = Math.floor(driver.speed);
    const speedRatio = Math.min(100, (driver.speed / 330) * 100);
    document.getElementById('speed-fill-bar').style.width = `${speedRatio}%`;
    
    // 3. Pedals
    document.getElementById('tel-throttle').style.width = `${driver.throttle}%`;
    document.getElementById('tel-throttle-val').innerText = `${driver.throttle}%`;
    
    document.getElementById('tel-brake').style.width = `${driver.brake}%`;
    document.getElementById('tel-brake-val').innerText = `${driver.brake}%`;
    
    // 4. ERS Battery
    document.getElementById('tel-ers').innerText = `${Math.floor(driver.ers)}%`;
    const ersCells = document.querySelectorAll('.ers-cell');
    const numActiveErs = Math.ceil((driver.ers / 100) * ersCells.length);
    ersCells.forEach((cell, i) => {
        if (i < numActiveErs) {
            cell.classList.add('active');
        } else {
            cell.classList.remove('active');
        }
    });
    
    // 5. Fuel
    document.getElementById('tel-fuel').innerText = driver.fuel > 10 ? `+0.12` : `-0.04`;
    document.getElementById('tel-fuel').className = `stat-value font-mono ${driver.fuel > 10 ? 'text-green' : 'log-red'}`;
    
    // 6. Push real-time telemetry into scrolling line graph
    speedHistory.push(driver.speed);
    speedHistory.shift();
    
    throttleHistory.push(driver.throttle);
    throttleHistory.shift();
    
    brakeHistory.push(driver.brake);
    brakeHistory.shift();
    
    renderTelemetryChart();
}

// Custom canvas charting loop
function renderTelemetryChart() {
    const canvas = document.getElementById('telemetry-chart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    ctx.clearRect(0, 0, 300, 150);
    
    const margin = 20;
    const width = 300 - margin * 2;
    const height = 150 - margin * 2;
    
    // Draw chart axes/grid
    ctx.strokeStyle = 'rgba(38, 36, 33, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(margin, margin);
    ctx.lineTo(margin, 150 - margin);
    ctx.lineTo(300 - margin, 150 - margin);
    ctx.stroke();
    
    // Horizontal gridlines
    for (let i = 0; i <= 3; i++) {
        const y = margin + (height / 3) * i;
        ctx.beginPath();
        ctx.moveTo(margin, y);
        ctx.lineTo(300 - margin, y);
        ctx.stroke();
    }
    
    // Plot Speed Profile
    ctx.strokeStyle = '#ff1801';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    
    speedHistory.forEach((speed, idx) => {
        const x = margin + (width / (speedHistory.length - 1)) * idx;
        const y = 150 - margin - (speed / 340) * height;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });
    ctx.stroke();
    
    // Plot Pedal Input overlays (smaller scale at the bottom)
    // Throttle: Green
    ctx.strokeStyle = 'rgba(0, 230, 118, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    throttleHistory.forEach((val, idx) => {
        const x = margin + (width / (throttleHistory.length - 1)) * idx;
        const y = 150 - margin - (val / 100) * (height / 3);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });
    ctx.stroke();
    
    // Brake: Red
    ctx.strokeStyle = 'rgba(255, 24, 1, 0.4)';
    ctx.beginPath();
    brakeHistory.forEach((val, idx) => {
        const x = margin + (width / (brakeHistory.length - 1)) * idx;
        const y = 150 - margin - (val / 100) * (height / 3);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });
    ctx.stroke();
}

// 12. RACE FLAG CONTROLS & DYNAMIC WEATHER SIM
function setRaceFlag(flag) {
    if (dataSource === 'LIVE') {
        addRaceLog("WARNING", "Race Control flags are automatically driven by the API in LIVE mode.", "YELLOW");
        return;
    }
    
    raceFlag = flag;
    
    // Remove active styling from all buttons
    const buttons = document.querySelectorAll('.flag-btn');
    buttons.forEach(btn => btn.classList.remove('active'));
    
    // Add active styling
    if (flag === 'GREEN') {
        document.getElementById('flag-green').classList.add('active');
        addRaceLog("RACE CONTROL", "Track Status: GREEN FLAG. DRS enabled.", "GREEN");
    } else if (flag === 'YELLOW') {
        document.getElementById('flag-yellow').classList.add('active');
        addRaceLog("RACE CONTROL", "Track Status: YELLOW FLAG (Sector 2). No overtaking.", "YELLOW");
    } else if (flag === 'VSC') {
        document.getElementById('flag-vsc').classList.add('active');
        addRaceLog("RACE CONTROL", "Track Status: VIRTUAL SAFETY CAR. Maintain delta speed.", "YELLOW");
    } else if (flag === 'SC') {
        document.getElementById('flag-sc').classList.add('active');
        addRaceLog("RACE CONTROL", "Track Status: SAFETY CAR DEPLOYED. Form queue.", "YELLOW");
    } else if (flag === 'RED') {
        document.getElementById('flag-red').classList.add('active');
        addRaceLog("RACE CONTROL", "Track Status: RED FLAG. Return all cars to the pit lane immediately.", "RED");
    }
}

// Update simulation speed scale
function updateSimSpeed(val) {
    simSpeed = parseInt(val);
    document.getElementById('speed-multiplier-val').innerText = `${simSpeed}x`;
    addRaceLog("SYSTEM", `Simulation time speed scaled to ${simSpeed}x warp.`, "WHITE");
}

// Restart simulation completely
function restartRace() {
    drivers.forEach((driver, idx) => {
        driver.progress = 0.95 - (idx * 0.015); // grid placement order
        driver.lap = 1;
        driver.pitstops = 0;
        driver.tyreWear = Math.floor(Math.random() * 8);
        driver.fuel = 75.0; // full fuel
        driver.ers = 100;
        driver.status = 'TRACK';
        driver.lastLapTime = '--:--.---';
        driver.bestLapTime = '1:34.902';
        driver.tyre = 'M';
    });
    
    setRaceFlag('GREEN');
    addRaceLog("RACE DIRECTOR", "Race Restarted. All grid places reset. LIGHTS OUT!", "GREEN");
}

// 13. MOBILE TAB SWITCHER CONTROLLER
function switchMobileTab(tabName) {
    // 1. Remove mobile-active class from all panels
    const leftPanel = document.querySelector('.panel-left');
    const centerPanel = document.querySelector('.panel-center');
    const rightPanel = document.querySelector('.panel-right');
    
    if (leftPanel) leftPanel.classList.remove('mobile-active');
    if (centerPanel) centerPanel.classList.remove('mobile-active');
    if (rightPanel) rightPanel.classList.remove('mobile-active');
    
    // 2. Add mobile-active to selected panel
    if (tabName === 'leaderboard' && leftPanel) {
        leftPanel.classList.add('mobile-active');
    } else if (tabName === 'track' && centerPanel) {
        centerPanel.classList.add('mobile-active');
    } else if (tabName === 'telemetry' && rightPanel) {
        rightPanel.classList.add('mobile-active');
    }
    
    // 3. Update tab buttons active classes
    const buttons = document.querySelectorAll('.nav-tab-btn');
    buttons.forEach(btn => btn.classList.remove('active'));
    
    const targetBtn = document.getElementById(`tab-${tabName}`);
    if (targetBtn) targetBtn.classList.add('active');
    
    addRaceLog("SYSTEM", `Mobile tab switched to: ${tabName.toUpperCase()}`, "WHITE");
}

// 14. LIVE OPENF1 API CLIENT INTEGRATION
function getClosestEntry(buffer, targetTimeMs) {
    if (!buffer || buffer.length === 0) return null;
    let low = 0;
    let high = buffer.length - 1;
    
    if (targetTimeMs <= buffer[0].timeMs) return buffer[0];
    if (targetTimeMs >= buffer[high].timeMs) return buffer[high];
    
    while (low <= high) {
        let mid = Math.floor((low + high) / 2);
        let midTime = buffer[mid].timeMs;
        
        if (midTime === targetTimeMs) {
            return buffer[mid];
        } else if (midTime < targetTimeMs) {
            low = mid + 1;
        } else {
            high = mid - 1;
        }
    }
    
    if (low >= buffer.length) return buffer[buffer.length - 1];
    if (high < 0) return buffer[0];
    
    if (Math.abs(buffer[low].timeMs - targetTimeMs) < Math.abs(buffer[high].timeMs - targetTimeMs)) {
        return buffer[low];
    } else {
        return buffer[high];
    }
}

function scaleTrackPoints(rawPoints) {
    if (!rawPoints || rawPoints.length === 0) return [];
    
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    
    rawPoints.forEach(pt => {
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;
    });
    
    const widthRange = maxX - minX;
    const heightRange = maxY - minY;
    
    if (widthRange === 0 || heightRange === 0) {
        return rawPoints.map(pt => ({ x: 350, y: 250, sector: 1 }));
    }
    
    const canvasWidth = 700;
    const canvasHeight = 500;
    const padding = 50;
    
    const targetWidth = canvasWidth - padding * 2;
    const targetHeight = canvasHeight - padding * 2;
    
    const scaleX = targetWidth / widthRange;
    const scaleY = targetHeight / heightRange;
    const scale = Math.min(scaleX, scaleY);
    
    const offsetX = padding + (targetWidth - widthRange * scale) / 2;
    const offsetY = padding + (targetHeight - heightRange * scale) / 2;
    
    liveScaleParams = { minX, maxX, minY, maxY, scale, offsetX, offsetY };
    
    return rawPoints.map((pt, index) => {
        let xScaled = offsetX + (pt.x - minX) * scale;
        let yScaled = offsetY + (maxY - pt.y) * scale;
        
        const progress = index / rawPoints.length;
        let sector = 1;
        if (progress >= 0.33 && progress < 0.66) sector = 2;
        else if (progress >= 0.66) sector = 3;
        
        return {
            x: xScaled,
            y: yScaled,
            sector: sector,
            timeMs: pt.timeMs,
            originalX: pt.x,
            originalY: pt.y
        };
    });
}

async function tryLoadSessionData(sessionKey) {
    const sessionRes = await fetch(`https://api.openf1.org/v1/sessions?session_key=${sessionKey}`);
    if (!sessionRes.ok) throw new Error(`HTTP error ${sessionRes.status} fetching session metadata`);
    const sessionList = await sessionRes.json();
    if (!sessionList || sessionList.length === 0) {
        throw new Error(`Session data not found for key: ${sessionKey}`);
    }
    const sessionData = sessionList[0];
    const key = sessionData.session_key;
    
    const [driversRes, stintsRes, lapsRes] = await Promise.all([
        fetch(`https://api.openf1.org/v1/drivers?session_key=${key}`),
        fetch(`https://api.openf1.org/v1/stints?session_key=${key}`),
        fetch(`https://api.openf1.org/v1/laps?session_key=${key}`)
    ]);
    
    if (!driversRes.ok || !stintsRes.ok || !lapsRes.ok) {
        throw new Error(`HTTP error syncing metadata for session key: ${key}`);
    }
    
    const apiDrivers = await driversRes.json();
    const apiStints = await stintsRes.json();
    const apiLaps = await lapsRes.json();
    
    if (!apiDrivers || apiDrivers.length === 0) {
        throw new Error(`Session ${key} returned an empty drivers list`);
    }
    
    return { sessionData, apiDrivers, apiStints, apiLaps };
}

async function initLiveF1Data() {
    isLiveLoading = true;
    addRaceLog("RACE CONTROL", "Connecting to OpenF1 real-time API...", "WHITE");
    
    let loadedData = null;
    try {
        // Try the latest session first
        loadedData = await tryLoadSessionData('latest');
        addRaceLog("RACE CONTROL", "Connected to the latest real-time session.", "GREEN");
    } catch (err) {
        console.warn("Failed to load latest active session:", err);
        addRaceLog("SYSTEM", "Latest session is inactive or incomplete. Falling back to Silverstone 2024.", "YELLOW");
        try {
            // Fallback to Silverstone 2024 (key 9558)
            loadedData = await tryLoadSessionData(9558);
            addRaceLog("RACE CONTROL", "Successfully loaded Silverstone 2024 fallback data.", "GREEN");
        } catch (fallbackErr) {
            console.error("Fallback load failed:", fallbackErr);
            addRaceLog("ERROR", "No active F1 data connection available.", "RED");
            setDataSource('SIM');
            isLiveLoading = false;
            return;
        }
    }
    
    const { sessionData, apiDrivers, apiStints, apiLaps } = loadedData;
    liveSessionKey = sessionData.session_key;
    
    // Update headers dynamically
    const trackHeader = document.querySelector('.title-with-subtitle h2');
    if (trackHeader) {
        trackHeader.innerText = `${sessionData.circuit_short_name.toUpperCase()} CIRCUIT`;
    }
    const subtitle = document.querySelector('.title-with-subtitle .subtitle');
    if (subtitle) {
        subtitle.innerText = `LIVE TRACK POSITIONS - ${sessionData.location.toUpperCase()}, ${sessionData.country_name.toUpperCase()}`;
    }
    const sessionBadge = document.getElementById('session-type');
    if (sessionBadge) {
        sessionBadge.innerText = `${sessionData.session_name.toUpperCase()} - LIVE API`;
    }
    
    addRaceLog("RACE CONTROL", `Successfully loaded ${sessionData.year} ${sessionData.circuit_short_name} GP (${sessionData.session_name}).`, "GREEN");
    
    // Fetch weather details
    try {
        const weatherRes = await fetch(`https://api.openf1.org/v1/weather?session_key=${liveSessionKey}`);
        const weatherData = await weatherRes.json();
        if (weatherData && weatherData.length > 0) {
            const latestWeather = weatherData[weatherData.length - 1];
            trackTemp = latestWeather.track_temperature;
            airTemp = latestWeather.air_temperature;
            rainProbability = latestWeather.rainfall === 1 ? 95 : (latestWeather.humidity > 70 ? 40 : 10);
            
            document.getElementById('track-temp').innerText = `${trackTemp}°C`;
            document.getElementById('air-temp').innerText = `${airTemp}°C`;
            document.getElementById('rain-prob').innerText = `${rainProbability}%`;
            
            if (latestWeather.rainfall === 1) {
                weatherState = 'WET';
                document.getElementById('rain-prob').className = 'info-value text-purple';
            } else if (latestWeather.humidity > 70) {
                weatherState = 'DAMP';
                document.getElementById('rain-prob').className = 'info-value text-yellow';
            } else {
                weatherState = 'DRY';
                document.getElementById('rain-prob').className = 'info-value text-blue';
            }
        }
    } catch (weatherErr) {
        console.error("Weather fetch failed:", weatherErr);
    }
    
    // Build new drivers list
    drivers.length = 0;
    
    apiDrivers.forEach(apiDriver => {
        if (apiDriver.name_acronym && !drivers.some(d => d.id === apiDriver.name_acronym)) {
            const dbDriver = F1_DRIVERS_DB[apiDriver.name_acronym] || {
                name: apiDriver.full_name,
                team: 'INDEPENDENT',
                color: '#787878',
                textLight: '#ffffff',
                number: apiDriver.driver_number
            };
            
            // Fetch compound and pit stops
            const driverStints = apiStints.filter(s => s.driver_number === apiDriver.driver_number);
            const pitstopsCount = Math.max(0, driverStints.length - 1);
            let tyreCompound = 'M';
            if (driverStints.length > 0) {
                const latestStint = driverStints[driverStints.length - 1];
                const compChar = latestStint.compound ? latestStint.compound.substring(0, 1).toUpperCase() : 'M';
                tyreCompound = compChar;
            }
            
            // Fetch lap timings
            const driverLaps = apiLaps.filter(l => l.driver_number === apiDriver.driver_number);
            let bestLapStr = '1:34.902';
            let lastLapStr = '--:--.---';
            const totalLapsCount = driverLaps.length;
            
            const completedLaps = driverLaps.filter(l => l.lap_duration !== null);
            if (completedLaps.length > 0) {
                const sortedByBest = [...completedLaps].sort((a, b) => a.lap_duration - b.lap_duration);
                bestLapStr = formatLapTime(sortedByBest[0].lap_duration);
                
                const sortedByNum = [...completedLaps].sort((a, b) => b.lap_number - a.lap_number);
                lastLapStr = formatLapTime(sortedByNum[0].lap_duration);
            }
            
            drivers.push({
                id: apiDriver.name_acronym,
                number: apiDriver.driver_number,
                name: dbDriver.name,
                team: dbDriver.team,
                color: dbDriver.color,
                textLight: dbDriver.textLight,
                speedBias: 1.0 + (Math.random() * 0.02 - 0.01),
                progress: Math.random(),
                lap: totalLapsCount || 1,
                pitstops: pitstopsCount,
                lastLapTime: lastLapStr,
                bestLapTime: bestLapStr,
                tyre: tyreCompound,
                tyreWear: Math.floor(10 + Math.random() * 25),
                ers: 80,
                fuel: 25.0,
                status: 'TRACK',
                sectorTimes: { s1: 28.5, s2: 36.5, s3: 26.5 }
            });
        }
    });
    
    // Ensure selectedDriverId is valid in the new set
    if (!drivers.some(d => d.id === selectedDriverId) && drivers.length > 0) {
        selectedDriverId = drivers[0].id;
    }
    
    addRaceLog("RACE CONTROL", `Successfully parsed ${drivers.length} grid positions.`, "GREEN");
    
    // Load telemetry for selected driver
    await loadLiveTelemetryForDriver(selectedDriverId);
}

async function loadLiveTelemetryForDriver(driverId) {
    isLiveLoading = true;
    addRaceLog("TELEMETRY", `Loading dynamic trajectory coordinates for ${driverId}...`, "WHITE");
    
    const driver = drivers.find(d => d.id === driverId);
    if (!driver) {
        isLiveLoading = false;
        return;
    }
    
    const driverNum = driver.number;
    
    try {
        const lapsRes = await fetch(`https://api.openf1.org/v1/laps?session_key=${liveSessionKey}&driver_number=${driverNum}`);
        const laps = await lapsRes.json();
        
        const completedLaps = laps.filter(l => l.lap_duration !== null && l.date_start !== null);
        if (completedLaps.length === 0) {
            throw new Error(`No completed laps found for driver ${driverId}`);
        }
        
        const bestLap = completedLaps.sort((a, b) => a.lap_duration - b.lap_duration)[0];
        
        const dateStart = bestLap.date_start;
        const duration = bestLap.lap_duration;
        const dateStartParsed = new Date(dateStart);
        const dateEndParsed = new Date(dateStartParsed.getTime() + duration * 1000);
        const dateEnd = dateEndParsed.toISOString();
        
        liveLapStartDate = dateStart;
        liveLapEndDate = dateEnd;
        liveTimeOffset = 0;
        
        addRaceLog("RACE CONTROL", `Streaming telemetry data for [${driverId}] Lap ${bestLap.lap_number} (${duration.toFixed(3)}s).`, "GREEN");
        
        const [locRes, telRes] = await Promise.all([
            fetch(`https://api.openf1.org/v1/location?session_key=${liveSessionKey}&driver_number=${driverNum}&date>=${encodeURIComponent(dateStart)}&date<=${encodeURIComponent(dateEnd)}`),
            fetch(`https://api.openf1.org/v1/car_data?session_key=${liveSessionKey}&driver_number=${driverNum}&date>=${encodeURIComponent(dateStart)}&date<=${encodeURIComponent(dateEnd)}`)
        ]);
        
        const locations = await locRes.json();
        const telemetry = await telRes.json();
        
        if (!locations || locations.length === 0 || !telemetry || telemetry.length === 0) {
            throw new Error("Telemetry buffers returned empty from the API");
        }
        
        // Cache parsed timestamps
        locations.forEach(item => {
            item.timeMs = new Date(item.date).getTime();
        });
        telemetry.forEach(item => {
            item.timeMs = new Date(item.date).getTime();
        });
        
        liveLocationBuffer = locations.sort((a, b) => a.timeMs - b.timeMs);
        liveTelemetryBuffer = telemetry.sort((a, b) => a.timeMs - b.timeMs);
        
        // Calculate dynamic track coordinate projections and scale factors
        liveTrackPointsScaled = scaleTrackPoints(liveLocationBuffer);
        
        addRaceLog("SYSTEM", `Loaded ${liveLocationBuffer.length} coordinates and ${liveTelemetryBuffer.length} telemetry samples. Canvas updated.`, "WHITE");
    } catch (err) {
        console.error("Live telemetry load failed:", err);
        addRaceLog("WARNING", `No completed laps found for [${driverId}].`, "YELLOW");
        
        // Find another driver who has a valid bestLapTime
        const fallbackDriver = drivers.find(d => d.bestLapTime && d.bestLapTime !== '--:--.---' && d.id !== driverId);
        if (fallbackDriver) {
            addRaceLog("TELEMETRY", `Automatically switching focus to leader [${fallbackDriver.id}] to retrieve telemetry.`, "WHITE");
            // Switch selection and load their telemetry
            selectedDriverId = fallbackDriver.id;
            renderLeaderboard();
            loadLiveTelemetryForDriver(fallbackDriver.id);
        } else {
            addRaceLog("ERROR", `No telemetry available for any driver in this session. Reverting to simulator.`, "RED");
            setDataSource('SIM');
        }
    } finally {
        isLiveLoading = false;
    }
}

function setDataSource(mode) {
    if (isLiveLoading) {
        addRaceLog("WARNING", "Please wait, live telemetry is currently loading...", "YELLOW");
        return;
    }
    
    dataSource = mode;
    
    const btnSim = document.getElementById('source-sim');
    const btnLive = document.getElementById('source-live');
    const speedSlider = document.getElementById('sim-speed-slider');
    const btnRestart = document.getElementById('btn-restart');
    
    if (mode === 'SIM') {
        if (btnSim) btnSim.classList.add('active');
        if (btnLive) btnLive.classList.remove('active');
        if (speedSlider) speedSlider.style.display = 'block';
        if (btnRestart) btnRestart.style.display = 'block';
        
        initializeTrackSpline();
        setupHighDPI('track-canvas', 700, 500);
        
        const trackHeader = document.querySelector('.title-with-subtitle h2');
        if (trackHeader) trackHeader.innerText = "SILVERSTONE CIRCUIT";
        const subtitle = document.querySelector('.title-with-subtitle .subtitle');
        if (subtitle) subtitle.innerText = "LIVE TRACK POSITIONS";
        const sessionBadge = document.getElementById('session-type');
        if (sessionBadge) sessionBadge.innerText = "RACE - LIVE";
        
        // Restore simulator drivers list
        drivers.length = 0;
        simulatorDriversBackup.forEach(d => drivers.push(JSON.parse(JSON.stringify(d))));
        
        // Match selection backup
        if (!drivers.some(d => d.id === selectedDriverId) && drivers.length > 0) {
            selectedDriverId = drivers[0].id;
        }
        
        sortLeaderboard();
        renderLeaderboard();
        
        liveTelemetryBuffer = [];
        liveLocationBuffer = [];
        liveTrackPointsScaled = [];
        
        addRaceLog("SYSTEM", "Switched back to local Physics Simulator mode.", "GREEN");
    } else if (mode === 'LIVE') {
        if (btnSim) btnSim.classList.remove('active');
        if (btnLive) btnLive.classList.add('active');
        if (speedSlider) speedSlider.style.display = 'none';
        if (btnRestart) btnRestart.style.display = 'none';
        
        initLiveF1Data();
    }
}
