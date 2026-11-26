# PathEcho

**Offline Long-Range Audio Vision Assistant** for hands-free spatial awareness, obstacle detection, and accessible navigation.

PathEcho is designed for visually impaired and low-vision users who need fast, reliable environmental feedback without relying on external network calls or holding a screen in front of their face. It combines directional spatial readouts (**Left**, **Ahead**, **Right**), stereo sonar chimes, spoken announcements, voice controls, and battery-aware pocket carry modes.

---

## Key Features

### Spatial Awareness & Scene Description
* **Live Camera & Practice Walk Modes:** Switch between active camera scanning and practice walk runs, pausing or resuming at any time.
* **Directional Field Readout:** Tracks **Left**, **Ahead**, and **Right** zones alongside a **Live Obstacle & Audio Log** showing **Current Field of View** counts and **Recent Audio Announcements**.
* **On-Demand Scene Description:** Request immediate spoken details of your surroundings whenever needed.
* **Long-Range Horizon Zoom:** Inspects distant center-horizon hazards (around **4m to 12m+**) in addition to nearby obstacles.
* **Battery Saver Video Toggle:** Hide live camera video (**Hide Video (Save Battery)**) when you only need audio, haptics, and status readouts.

### Audio, Voice & Tactile Feedback
* **Hands-Free Voice Control:** Toggle the microphone or type/test voice commands directly. Supported voice phrases include:
  * `"Start camera"`
  * `"Describe surroundings"`
  * `"Pocket mode on"`
  * `"Low battery mode"`
  * `"Speak faster"` / `"Speak slower"`
  * `"Minimal alerts"`
  * `"High contrast"`
  * `"Dark mode"`
  * `"Help"`
* **Stereo Spatial Sonar Chimes:** Directional audio cues help distinguish left, center, and right spatial feedback.
* **Adjustable Speech Speed & Volume:** Fine-tune voice pacing (e.g., `1.05 x`) and output volume (e.g., `90 %`).
* **Pocket Vibration Alerts:** Tactile vibration feedback for close-range hazards when carrying the device in a pocket.

### Battery Profiles & Eco Engineering
Choose the scanning cadence that matches your route and battery level:
* **Eco Pocket (1.5 FPS · Motion-gated AI):** Downscales frames to **160x120 pixels** at **1.5 FPS** behind motion gating to stretch battery life during long walks.
* **Balanced (3 FPS · Everyday walk):** Default everyday balance between responsiveness and power efficiency.
* **Precision (6 FPS · Busy streets):** Higher frame rate for denser environments and faster-moving obstacles.

---

## Pocket Carry Usage

PathEcho supports hands-free operation while carried in a shirt pocket, jacket pocket, or lanyard:

1. **Lens Alignment:** Position the rear camera lens **1 to 2 cm above the pocket rim** so it has an unobstructed view of the path ahead.
2. **Fabric Coverage Protection:** If fabric covers the lens, PathEcho is designed to alert you by voice and pause active scanning rather than feeding blocked frames.
3. **Pocket Vibration & Sonar:** Rely on **Pocket Vibration Alerts** and **Stereo Spatial Sonar Chimes** for immediate and directional cues without looking at the screen.
4. **OLED Screen Lock:** Enable **Pocket Shield** to black out OLED pixels while walking so accidental touches or screen glow do not drain power or distract you.

---

## Keyboard Shortcuts & Quick Controls

PathEcho provides single-key shortcuts alongside dedicated **Start**, **Describe**, and **Voice** controls:

| Key / Control | Action |
| :--- | :--- |
| `Space` | Start or pause vision scanning (**Start Vision**) |
| `D` | Speak an immediate surroundings summary (**Describe Surroundings**) |
| `V` | Toggle the voice microphone |
| `P` | Toggle **Pocket Shield** (OLED screen blackout for pocket carry) |
| `M` | Cycle or toggle audio / alert mode controls |

---

## Accessibility Modes

* **Spoken Detail Levels:** Switch between **Minimal Hazards**, **Balanced**, and **Detailed** announcements depending on how much information you want while moving.
* **Visual Contrast Themes:** Switch between **OLED Obsidian** (deep dark theme for low glare and OLED power savings) and **Daylight Contrast** (high-visibility contrast for bright outdoor conditions).
* **Motion & Animation Controls:** Enable **Reduce Visual Animations** to minimize motion on screen.
* **Screen-Reader & Keyboard Support:** Built with keyboard shortcuts and screen-reader-friendly controls so navigation does not depend on pointer precision.

---

## Privacy & Connectivity Note

PathEcho's architecture is designed around **local/offline processing** without external network calls for speech and spatial vision. If running inside a web preview or cloud studio wrapper, note that the host environment itself may show a network connection status even when core vision/speech processing runs locally—always verify permissions (**Camera** and **Microphone**) and offline behavior on your target device before relying on it outdoors.

---

## Getting Started

1. Open the PathEcho web app or hosted build.
2. Grant **Camera** and **Microphone** permissions when prompted.
3. Select your preferred **Battery Profile** (**Eco Pocket**, **Balanced**, or **Precision**), **Spoken Detail** level, and **Visual Contrast Theme**.
4. Press `Space` (or say `"Start camera"`) and use `D`, `V`, `P`, or `M` for quick hands-free control.
