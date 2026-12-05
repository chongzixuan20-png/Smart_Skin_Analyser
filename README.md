# Smart Skin Analyser

Smart Skin Analyser is an AI-assisted skin screening prototype that combines computer vision, camera-based image acquisition and structured case documentation. It accepts images from a computer webcam, an ESP32-CAM module or an uploaded photograph and uses a trained Roboflow object detection model to identify possible skin conditions.

The system brings image screening, symptom questionnaires, case history and report generation into a single web interface. Its purpose is to explore how computer vision and low-cost camera hardware can support preliminary skin screening and documentation.

> **Important:** This is an experimental screening prototype, not a clinically validated diagnostic device. Predictions, confidence scores and questionnaire scores must not be used to confirm or rule out a disease or make treatment decisions. Use non-identifiable reference images and fictional patient information during testing. Images submitted for analysis are sent to Roboflow's cloud service.

## Table of Contents

- [Minimum Viable Product (MVP)](#minimum-viable-product-mvp)
- [Supported Conditions](#supported-conditions)
- [How the System Works](#how-the-system-works)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Installation and Setup](#installation-and-setup)
- [User Manual](#user-manual)
- [Testing and Troubleshooting](#testing-and-troubleshooting)
- [Project Structure](#project-structure)
- [Limitations and Privacy](#limitations-and-privacy)

## Minimum Viable Product (MVP)

| Feature | Description |
| --- | --- |
| Automatic webcam screening | Captures webcam frames and repeatedly sends them for model inference once the camera is started. |
| ESP32-CAM screening | Retrieves JPEG snapshots from an ESP32-CAM on the local network for automatic analysis. |
| Image upload | Supports drag-and-drop and file browsing, with image preview, replacement, removal and file validation. |
| AI-assisted skin condition detection | Uses a trained Roboflow object detection model to return possible condition labels and prediction scores. |
| Detection visualisation | Displays the latest analysed image, predicted condition, model score and a bounding box when coordinates are available. |
| Capture / Freeze | Saves the latest supported analysed image together with its corresponding prediction, and stops live scanning. |
| Patient information | Associates a case with a user-entered patient ID and age. |
| Clinical questionnaire | Presents condition-specific questions with Yes, No and Not sure responses; calculates an experimental questionnaire score and composite score. |
| Detection history | Stores cases locally, displays report references and timestamps, and supports searching, filtering and deleting records. |
| Reporting and export | Provides a detailed screening report, PDF download and CSV export of history records. |
| Uncertainty and error handling | Reports inconclusive results for low-confidence, missing, conflicting or unsupported predictions; reports API or camera failures explicitly. |

## Supported Conditions

The application recognises the following condition labels:

- Acne
- Chickenpox
- Monkeypox (mpox)
- Psoriasis
- Ringworm
- Measles
- Warts
- Healthy Skin (only when explicitly predicted by the model)

Actual recognition depends on the classes included in the deployed model. This list describes application-supported labels, not independently verified training coverage. An empty detection result does not establish that skin is healthy.

## How the System Works

1. **Image acquisition:** The user starts a webcam or ESP32-CAM, or selects a reference image from their device.
2. **Image preparation:** The browser uses an HTML canvas to resize the image proportionally to a maximum dimension of 800 pixels and encode it as JPEG.
3. **Inference request:** The frontend sends the image to the Node.js/Express backend through `/api/analyze-skin`. The backend calls the hosted Roboflow model using server-side credentials.
4. **Prediction processing:** The backend checks model confidence, supported labels and competing predictions. Valid detection coordinates are converted into relative bounding-box positions. No detection, low-confidence or ambiguous output is treated as inconclusive.
5. **Results display:** The interface presents the possible condition and model confidence score. Webcam and ESP32-CAM screening automatically repeat after each completed request, with a 1.5-second pause. The previous completed result remains visible while the next request is processing.
6. **Case capture:** The user enters a patient ID and age, then selects **Capture / Freeze** once a supported prediction is available. The corresponding analysed image and prediction are saved together.
7. **Questionnaire:** The user answers the condition-specific questions and submits the assessment. The questionnaire and model scores are combined into an experimental composite; it is not a medical probability.
8. **Case documentation:** The case is stored in the browser's local storage. Users can review records and export reports through the History section.

## Technology Stack
![Smart Skin Analyser System Architecture](./public/assets/System_Architecture.jpg)
| Layer | Technologies | Purpose |
| --- | --- | --- |
| Frontend | React 19, TypeScript | Interactive web interface and application logic |
| Styling | Tailwind CSS 4, CSS, Lucide React | Responsive layouts, visual components and icons |
| Development | Vite, tsx, npm | Development server, TypeScript execution and package management |
| Backend | Node.js, Express 4 | API endpoints, camera snapshot proxy and inference requests |
| AI model | Roboflow 3.0 Object Detection (Fast) | Hosted image detection and confidence scores |
| Hardware input | Webcam, ESP32-CAM | Image capture |
| Image preparation | Browser MediaDevices API, HTML Canvas | Webcam access, frame extraction, resizing and JPEG encoding |
| Storage | Browser localStorage | Local case and history persistence |
| Reports | jsPDF, browser CSV export | PDF screening reports and CSV history export |
| Configuration | dotenv | Server-side environment configuration |
| Testing | Node.js test runner, TypeScript compiler | Prediction logic tests and static type checks |

### Model Configuration

| Property | Value |
| --- | --- |
| Model ID | `smart-skin-analyser-modify-1-u79hf/1` |
| Model version | 1 |
| Model type | Roboflow 3.0 Object Detection (Fast) |
| Inference | Roboflow hosted direct model API |

The model dashboard reports validation mAP@50 of 75.7%, precision of 71.5%, recall of 73.9% and F1 of 72.7%. These are object detection validation metrics, not patient-level diagnostic accuracy. The application has not independently reproduced these results.

## System Architecture

![Smart Skin Analyser system architecture](./system-architecture.png)

The browser handles camera access, image preparation, the screening interface and local case storage. The Express server handles Roboflow requests and retrieves ESP32-CAM snapshots over the local network. Roboflow performs inference in the cloud and returns predictions to the backend. The backend normalises predictions before returning them to the browser. The reporting module generates PDF and CSV files locally.

### API Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Checks whether model and camera configuration values are present. |
| POST | `/api/analyze-skin` | Sends a JPEG image for Roboflow inference and returns processed predictions. |
| GET | `/api/esp32/frame` | Retrieves a JPEG snapshot from the configured local ESP32-CAM. |

## Installation and Setup

### 1. Prerequisites

- Node.js 22 LTS or a compatible newer version, with npm.
- A modern web browser such as Google Chrome or Microsoft Edge.
- Internet access for hosted Roboflow inference.
- A private Roboflow API key with access to the trained model.
- A webcam for webcam screening (optional for image upload).
- An ESP32-CAM with working JPEG snapshot firmware (optional for ESP32 screening).
- Visual Studio Code is recommended for editing configuration files.

Check Node.js and npm installation using Command Prompt or a terminal:

```bash
node -v
npm -v
```

Node.js can be downloaded from [nodejs.org](https://nodejs.org/).

### 2. Download the project

1. Open the Smart Skin Analyser repository on GitHub.
2. Click **Code** and select **Download ZIP**.
3. Extract the ZIP file to a folder on your computer.
4. Open the extracted project folder in Visual Studio Code.
5. Open **Terminal > New Terminal**.

Make sure the current terminal directory contains `package.json`, `server.ts` and `.env.example`. If the ZIP extracts into a nested folder, enter that folder before running the installation commands.

### 3. Install dependencies

```bash
npm install
```

### 4. Configure the environment

Create a file named `.env` in the same directory as `package.json`. If one already exists, edit it instead of overwriting it.

**Windows Command Prompt:**

```cmd
copy .env.example .env
```

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env
```

**macOS / Linux:**

```bash
cp .env.example .env
```

Open `.env` and enter the following values:

```env
ROBOFLOW_API_KEY=YOUR_PRIVATE_API_KEY
ROBOFLOW_MODEL_ID=smart-skin-analyser-modify-1-u79hf/1
ROBOFLOW_THRESHOLD=0.50
ROBOFLOW_CLASS_MAP={}
ESP32_CAPTURE_URL=http://192.168.1.100/capture
```

| Variable | Description |
| --- | --- |
| `ROBOFLOW_API_KEY` | Private API key from your Roboflow workspace. |
| `ROBOFLOW_MODEL_ID` | Trained model identifier and version. |
| `ROBOFLOW_THRESHOLD` | Minimum accepted model score, from greater than 0 to 1. The example 0.50 is a provisional testing threshold, not a clinically validated cutoff. |
| `ROBOFLOW_CLASS_MAP` | Optional JSON mapping of exact model labels to equivalent supported application labels. |
| `ESP32_CAPTURE_URL` | Actual HTTP JPEG snapshot endpoint of your ESP32-CAM on a supported private IP address. |

To obtain a key, sign in to [Roboflow](https://app.roboflow.com/), open the relevant workspace settings and locate **API Keys**. Use a private key with appropriate permissions. Never commit `.env` or publish credentials in screenshots, source files or repository documentation. The `.env.example` file is only a template; it is not the active configuration.

The ESP32-CAM address above is an example. It is not required for testing webcam or uploaded images; replace it before testing the physical device.

### 5. Start the application

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. Keep the terminal running while using the application.

To verify configuration, open [http://localhost:3000/api/health](http://localhost:3000/api/health). The response should contain `"configured": true` and your model ID. This confirms configuration is present; a successful image inference is required to verify actual Roboflow connectivity.

Press `Ctrl+C` in the terminal to stop the server. Restart it after modifying `.env`.

### 6. ESP32-CAM setup (optional)

1. Ensure the ESP32-CAM has compatible firmware that exposes an HTTP JPEG snapshot endpoint (such as `/capture`). The web project does not include the device firmware.
2. Connect the computer and ESP32-CAM to a network where the computer can reach the device and access the internet.
3. Determine the device's local IP address, for example through its firmware's serial monitor output or router device list.
4. Test the snapshot URL in the browser, such as `http://192.168.1.105/capture`. It should return a JPEG photograph.
5. Set `ESP32_CAPTURE_URL` in `.env` to that actual URL.
6. Restart the application and open [http://localhost:3000/api/esp32/frame](http://localhost:3000/api/esp32/frame). Confirm that a camera image appears.

The current implementation uses repeated JPEG snapshots, not an MJPEG `/stream` endpoint. Firmware that only supports streaming must be adapted before using this feature.

## User Manual

### A. Start a new screening case

1. Open Smart Skin Analyser and navigate to **Live Detection**.
2. Enter a fictional **Patient ID** (e.g. `000001`) and **Age (Years)** (e.g. `25`). These fields are required before saving a case.
3. Choose **Webcam**, **ESP32-CAM** or **Upload photo** in the Live Skin Screening panel.

### B. Automatic webcam screening

1. Select **Webcam** and click **Start camera**.
2. Allow camera access when prompted by the browser.
3. Place a clear, non-identifiable reference image in front of the webcam. Keep it in focus and minimise glare.
4. The application automatically analyses camera frames; no manual Analyse button is needed.
5. Review the latest analysed frame, possible condition, model score and bounding box if available.
6. Select **Capture / Freeze** when a supported prediction is displayed, or **Stop camera** to end scanning without saving.

### C. Automatic ESP32-CAM screening

1. Complete the ESP32-CAM setup above.
2. Select **ESP32-CAM**, then **Start camera**.
3. Position the reference image in front of the hardware camera and check the captured image.
4. The system repeatedly obtains snapshots and updates the prediction.
5. Select **Capture / Freeze** to retain the latest supported analysed frame, or **Stop camera** to end scanning.

### D. Upload an image

1. Select **Upload photo**.
2. Drag and drop a reference image into the upload container or click it to browse files.
3. Choose a JPG, PNG or WebP image, at most 10 MB and at least 160 × 160 pixels.
4. Review the image preview, then click **Analyse image**.
5. Review the prediction and model confidence. Use **Replace image** or the remove button to choose another image if necessary.
6. Select **Capture / Freeze** to save the supported result.

### E. Complete the questionnaire

1. After capturing a case, scroll to the questionnaire section.
2. Answer the condition-specific questions using **Yes**, **No** or **Not sure**.
3. Click **Submit Assessment** after answering all questions.
4. Review the questionnaire and composite scores as experimental indicators only.

### F. Review and export records

1. Open **History** from the navigation bar.
2. Locate the saved case by patient ID or report reference.
3. Select the record to view its report, including the captured image, prediction and questionnaire information.
4. Click **Download Medical PDF** to save the report as a PDF.
5. In History, use **Export CSV** to export the records, or the delete action to remove an unwanted record.
6. Use **New case** in Live Detection to reset the current session and begin another screening. Previously saved history remains unless deleted or reset.

## Testing and Troubleshooting

Run the supplied prediction-processing tests and optional TypeScript checks from the project directory:

```bash
npm test
npm run lint
```

### Recommended test sequence

| Test | Expected behaviour |
| --- | --- |
| Upload an independently labelled reference image | Displays the supported prediction or an inconclusive result. |
| Start the webcam | Automatic inference begins after the camera is ready. |
| Change the reference image during live scanning | New analysed frames and predictions appear after each completed request. |
| Start ESP32-CAM | Receives JPEG snapshots and automatically analyses them. |
| Capture / Freeze during scanning | Stops scanning and retains the corresponding completed frame and prediction. |
| Missing credentials or network failure | Displays an error; does not substitute a healthy result. |
| Low-confidence or unsupported prediction | Displays an inconclusive result. |
| Complete the questionnaire and export a report | The case is updated locally and can be exported. |

Compare the same reference images through direct upload, webcam and ESP32-CAM to assess the impact of image quality. Use independent test images, not only training samples. Record incorrect and inconclusive results as well as correct ones.

### Common issues

| Issue | Resolution |
| --- | --- |
| `ENOENT` / missing `package.json` | Enter the extracted project directory that contains `package.json`. |
| Configure Roboflow API key error | Create `.env` (not just `.env.example`), enter a valid key and model ID, save and restart. |
| Roboflow HTTP error | Check key permissions, model availability, credits and internet connectivity. |
| Port 3000 already in use | Stop the existing server, then restart the intended project. |
| Webcam does not open | Allow browser camera permission, close other camera applications and use localhost. |
| ESP32 snapshot unavailable | Check the configured private IP, Wi-Fi, power and JPEG capture endpoint. |
| Incorrect or inconclusive predictions | Check lighting, focus, supported classes, confidence threshold and model limitations. |
| Old interface appears | Confirm the correct project directory is running and refresh the browser. |

## Project Structure

```text
Smart_skin_analyzer-main/
├── public/                         # Static assets
├── src/
│   ├── components/                 # Camera, results, questionnaire, history and report UI
│   ├── data/
│   │   └── diseaseDatabase.ts      # Condition labels and questionnaire definitions
│   ├── services/
│   │   ├── skinAnalysisService.ts  # Image preparation and API requests
│   │   ├── storageService.ts       # Local case storage and CSV export
│   │   └── pdfReportGenerator.ts   # PDF generation
│   ├── App.tsx                     # Main application and case workflow
│   ├── index.css                   # Application styles
│   ├── main.tsx                    # React entry point
│   └── types.ts                    # TypeScript data models
├── tests/                          # Inference unit tests
├── .env.example                    # Configuration template
├── .gitignore                      # Excludes private environment files
├── inference.mjs                   # Prediction normalisation
├── server.ts                       # Express backend and Vite integration
├── package.json                    # Dependencies and commands
├── vite.config.ts                  # Vite configuration
├── system-architecture.png         # Architecture diagram
└── README.md                       # Project documentation
```

## Limitations and Privacy

- The application is a local experimental prototype, not a medical device or substitute for professional assessment.
- The model may misclassify visually similar conditions, miss lesions or perform differently across skin tones, camera types and lighting conditions.
- Automatic screening uses periodic cloud inference, not frame-by-frame video inference. Its update speed depends on camera response, network latency and service availability. Repeated scanning consumes inference credits.
- Confidence values represent model prediction scores, not clinical accuracy. Questionnaire and composite scores are unvalidated heuristics.
- Images are transmitted to Roboflow. Avoid real patient identifiers and identifiable medical photographs. Verify applicable privacy, consent and data-handling requirements before any real-world deployment.
- Browser localStorage is not a secure clinical database; records can be lost when browser data is cleared and are not synchronised across devices. Report references may be renumbered when records are deleted.
- ESP32-CAM requires compatible firmware and local network connectivity. Other physical sensors are not integrated into the current web application's telemetry.
- Clinical evaluation, secure storage, access controls and prospective testing would be required before deployment in a healthcare environment.
