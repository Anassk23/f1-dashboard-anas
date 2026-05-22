# Formula 1 Real-Time Telemetry & Analysis Dashboard

A premium, high-fidelity real-time telemetry and analysis dashboard for Formula 1 racing. Designed with a luxurious, sand-beige chronograph chronograph-aesthetic, it allows users to stream live/historical telemetry from actual F1 grand prix sessions or run an advanced local race simulator with dynamic weather, tyre wear strategy, and safety car physics.

## 🔗 Live Deploy & Repository

* **Live Web App:** [https://f1-dashboard-anas.web.app](https://f1-dashboard-anas.web.app)
* **GitHub Repository:** [https://github.com/Anassk23/f1-dashboard-anas](https://github.com/Anassk23/f1-dashboard-anas)

---

## 🌟 Key Features

### 1. Live F1 API Integration (OpenF1)
* **Dynamic Track Splines:** Fetches absolute GPS coordinate points from the public **OpenF1 API** for any active driver's latest completed lap, automatically scaling and mapping coordinates to a logical 2D track canvas. No hardcoded track templates are required!
* **High-Frequency Telemetry:** Streams real-time driver inputs, including car speed, engine RPM, active gears, throttle, and brake pedal inputs.
* **$O(\log N)$ Binary Search Interpolation:** Telemetry buffers are interpolated smoothly using an $O(\log N)$ binary search algorithm to align visual dial playback with a virtual lap clock.
* **Real-time Leaderboard & Weather:** Populates active tyre compounds, stint durations, pit-stop counts, best lap times, and actual circuit track/air temperatures directly from active sessions.

### 2. Advanced Local Race Simulator
* **Safety Car Bunching & Queueing:** Triggering the `SAFETY CAR` flag initiates realistic queueing logic. Cars dynamically decelerate to maintain realistic gaps behind the leader, with catch-up speeds for trailing cars.
* **Dynamic Weather Cycles:** The simulator shifts dynamically from `DRY` ➔ `DAMP` ➔ `WET`.
* **Wet-Track Strategy & Penalties:** Slick tyres (`S`, `M`, `H`) suffer heavy traction loss and increased wear rate on wet asphalt. The AI drivers strategically enter the pits to swap to Intermediates (`I`) or Wets (`W`) depending on changing track moisture levels.
* **Canvas Rain Canvas Overlay:** Features realistic, slanting animated rain streaks and expanding splatter ripples directly over the track map.

### 3. Premium Chronograph Styling
* Styled with low-contrast warm sand shadows, milk-glass inset outlines, and high-readability charcoal text elements.
* Replaces default inputs with translucent cream glass telemetry panels, a highly legible dark-themed driver label layout, and elegant radial telemetry gauges.

### 4. Fully Mobile-Responsive
* Adapts into full-screen tab views on smaller devices.
* Uses bottom glass navigation tabs to switch between **Leaderboard**, **Track Visualizer**, and **Telemetry Panels** seamlessly.

---

## 🛠️ Technology Stack

* **Frontend Structure:** Semantic HTML5
* **Logic & Rendering:** Vanilla ES6+ JavaScript, Canvas API (2D Context)
* **Design & Animations:** Custom Vanilla CSS (HSL-tailored variables, Glassmorphism, Micro-interactions)
* **Backend Hosting:** Firebase Hosting (Google Edge CDN)
* **Data Provider:** OpenF1 Public API (`https://openf1.org/`)

---

## 🚀 Local Development

To run this project locally on your machine, you do not need any compilation or build tools. You can run it directly:

1. **Clone the repository:**
   ```bash
   git clone https://github.com/Anassk23/f1-dashboard-anas.git
   cd f1-dashboard-anas
   ```
2. **Start a local HTTP server:**
   You can use python's built-in static server to host the files:
   ```bash
   python3 -m http.server 8081
   ```
3. **Open in browser:**
   Navigate to `http://localhost:8081` in your web browser.

---

## 📦 Deployment to Firebase Hosting

To deploy updates to Firebase Hosting, make sure you have the Firebase CLI tools installed and logged in:

1. **Authenticate the Firebase CLI:**
   ```bash
   npx -y firebase-tools@latest login
   ```
2. **Deploy Hosting assets:**
   ```bash
   npx -y firebase-tools@latest deploy --only hosting
   ```
