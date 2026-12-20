MatchupIQ – AI-Powered Cricket Technique Analysis & Performance Intelligence

## 1. Project Overview

**MatchupIQ** is an AI-powered cricket performance analysis platform designed to help batsmen understand, evaluate and improve their batting techniques through video-based analysis.

The platform aims to identify technical weaknesses in a batsman's performance and compare them with successful batting techniques demonstrated by other players against similar bowling deliveries.

By combining Computer Vision, Artificial Intelligence and performance analytics, MatchupIQ provides a structured approach to cricket technique analysis and player development.

The main objective is to transform cricket video footage into meaningful performance insights that can help players, coaches and analysts make better technical decisions.

## 2. Problem Statement

Cricket batsmen frequently struggle against particular bowlers, bowling styles and delivery types.

Traditional coaching methods depend heavily on manual observation, which can make detailed technique comparisons time-consuming and difficult.

Existing video analysis methods may also lack structured comparisons between players facing similar bowling conditions.

MatchupIQ addresses these challenges by introducing an AI-assisted system that analyses batting movements and helps identify technical differences between players.

## 3. Proposed Solution

MatchupIQ uses video processing and pose estimation to analyse batting movements.

The system is designed around the following workflow:

1. Upload cricket batting videos.
2. Extract important frames from the video.
3. Detect and estimate the player's body pose.
4. Identify relevant batting movement phases.
5. Extract body-joint coordinates and movement information.
6. Compare technical movements across comparable deliveries.
7. Identify potential technical differences.
8. Generate performance insights and improvement recommendations.

### Example Scenario

Suppose Player A struggles against short-pitched deliveries.

Player B demonstrates better performance against comparable deliveries.

MatchupIQ aims to compare their:

- Initial batting stance.
- Trigger movement.
- Foot positioning.
- Head stability.
- Body balance.
- Batting movement.
- Follow-through.

The comparison can help identify differences in technique and suggest areas for improvement.

**Important:** Meaningful comparisons require similar delivery conditions, camera perspectives and movement phases.

## 4. Core Features

### Video-Based Analysis
- Cricket video uploading.
- Video frame extraction.
- Keyframe identification.
- Motion analysis.

### Computer Vision
- Human pose estimation.
- Body-joint landmark extraction.
- Movement coordinate analysis.
- AI-assisted player detection.

### Cricket Technique Analysis
- Batting stance analysis.
- Trigger movement analysis.
- Footwork analysis.
- Stride analysis.
- Follow-through analysis.

### Performance Intelligence
- Player technique comparison.
- Identification of potential technical weaknesses.
- Performance tracking.
- AI-assisted recommendations.

### Authentication
- Google sign-in using Firebase Authentication.
- Firebase ID token verification.
- Protected backend operations.

### Database Management
- PostgreSQL database.
- Drizzle ORM.
- Structured player and performance records.
- Video analysis and session storage.

## 5. Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, TypeScript |
| Backend | Node.js, Express |
| Build Tool | Vite |
| Computer Vision | OpenCV |
| Pose Estimation | MediaPipe |
| Object Detection | YOLOv8 / Ultralytics |
| CV API | Python, FastAPI |
| Machine Learning | PyTorch |
| Database | PostgreSQL |
| ORM | Drizzle ORM |
| Authentication | Firebase Authentication |
| API Documentation | Swagger / OpenAPI |
| Runtime | Node.js and Python |

## 6. System Architecture

The MatchupIQ architecture consists of four primary components.

### A. Frontend Application

The frontend provides the user interface for:
- User authentication.
- Video uploading.
- Player information.
- Performance dashboards.
- Analysis results.
- Technique comparisons.

### B. Node.js Backend

The Node.js backend manages:
- API requests.
- User authentication verification.
- Database operations.
- Video analysis requests.
- Communication between frontend and Python services.

### C. Python Computer Vision Service

The Python service performs video processing and computer vision operations.

It uses:
- OpenCV for video processing.
- MediaPipe for pose estimation.
- YOLO for object detection capabilities.
- FastAPI for exposing analysis endpoints.

### D. PostgreSQL Database

PostgreSQL stores structured application information, including:
- Users.
- Players.
- Matches.
- Batting statistics.
- Bowling statistics.
- Video uploads.
- Analysis sessions.
- Player comparisons.
- AI recommendations.
- Final reports.

## 7. How the System Works

### Step 1: User Authentication

Users authenticate through their Google accounts using Firebase Authentication.

The frontend obtains a Firebase ID token, which is verified by the backend before protected operations are performed.

### Step 2: Video Upload

The user uploads a cricket video through the MatchupIQ dashboard.

The video is passed to the backend and Python computer vision service for analysis.

### Step 3: Video Processing

OpenCV processes the video and extracts selected frames.

Important information includes:
- Video frame rate.
- Total frame count.
- Frame timestamps.
- Selected keyframes.

### Step 4: Pose Estimation

MediaPipe estimates body landmarks, including:

- Nose.
- Shoulders.
- Elbows.
- Wrists.
- Hips.
- Knees.
- Ankles.

The landmark coordinates help represent the player's body position and movement.

### Step 5: Movement Analysis

The system extracts movement information and assigns algorithmic batting phase labels such as:

- Stance.
- Trigger Movement.
- Stride / Back-Foot Plant.
- Point of Contact.
- Follow-Through.

These labels require further validation against actual cricket events.

### Step 6: Performance Comparison

The extracted movement information can be used to compare batting techniques across players.

Comparisons should consider:
- Bowling delivery type.
- Line and length.
- Bowling speed.
- Camera angle.
- Movement phase.

### Step 7: Recommendations

The long-term objective is to generate meaningful technique insights and personalised practice recommendations.

## 8. Project Structure

The project follows a structure similar to:

```text
MatchupIQ/
│
├── src/
│   ├── components/
│   ├── pages/
│   ├── lib/
│   │   ├── firebase.ts
│   │   └── firebase-admin.ts
│   ├── middleware/
│   │   └── auth.ts
│   └── db/
│       ├── schema.ts
│       ├── index.ts
│       └── drizzle.config.ts
│
├── python_cv_service/
│   ├── main.py
│   ├── requirements.txt
│   └── cv_uploads/
│
├── drizzle/
│   └── SQL migration files
│
├── firebase-applet-config.json
├── package.json
├── package-lock.json
├── .env.example
├── .gitignore
├── server.ts
└── README.md
```

## 9. Installation and Setup

### Prerequisites

Install the following software:

- Node.js and npm.
- Python 3.11.
- PostgreSQL.
- pgAdmin 4.
- Git.
- A Firebase project.

### Step 1: Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd MatchupIQ
```

### Step 2: Install Node.js Dependencies

```bash
npm install --legacy-peer-deps
```

If the project requires the React compatibility package:

```bash
npm install react-is --legacy-peer-deps
```

### Step 3: Create Python Virtual Environment

Python 3.11 is recommended for compatibility with the specified MediaPipe version.

```bash
py -3.11 -m venv .venv311
```

Activate the environment on Windows:

```powershell
.\.venv311\Scripts\Activate.ps1
```

### Step 4: Install Python Dependencies

```bash
python -m pip install --upgrade pip
```

```bash
python -m pip install -r python_cv_service/requirements.txt
```

Verify the important computer vision packages:

```bash
python -c "import cv2, mediapipe, fastapi, ultralytics; print('CV packages installed successfully')"
```

## 10. PostgreSQL Database Configuration

Install and start PostgreSQL.

Open pgAdmin and create a database:

```sql
CREATE DATABASE matchupiq_app2;
```

Configure the database connection in the project's `.env` file.

Example:

```env
SQL_HOST=localhost
SQL_PORT=5432
SQL_DB_NAME=matchupiq_app2
SQL_USER=postgres
SQL_PASSWORD=YOUR_POSTGRES_PASSWORD

SQL_ADMIN_USER=postgres
SQL_ADMIN_PASSWORD=YOUR_POSTGRES_PASSWORD
```

Replace the example credentials with your actual local PostgreSQL settings.

### Database Migration

Generate migration files:

```bash
npx drizzle-kit generate --config=src/db/drizzle.config.ts
```

Apply migrations:

```bash
npx drizzle-kit migrate --config=src/db/drizzle.config.ts
```

The current application schema contains 19 tables.

## 11. Firebase Google Authentication Setup

MatchupIQ uses Firebase Authentication for Google sign-in.

### Step 1: Create Firebase Project

Visit:

https://console.firebase.google.com/

Create a Firebase project.

### Step 2: Register Web Application

Register MatchupIQ as a Web App in Firebase.

### Step 3: Enable Google Authentication

Navigate to:

```text
Firebase Console
→ Authentication
→ Sign-in method
→ Google
```

Enable Google authentication and select a support email.

### Step 4: Configure Authorized Domains

Add the required development and production domains.

For local development:

```text
localhost
```

### Step 5: Configure Firebase Application

Update:

```text
firebase-applet-config.json
```

with the new Firebase Web App configuration.

Do not publish private service-account credentials or secrets.

## 12. Running the Application

MatchupIQ requires two services to run independently during local development.

### Terminal 1: Start Node.js Application

From the project root:

```bash
npm run dev
```

The application should be available at:

```text
http://localhost:3000
```

### Terminal 2: Start Python Computer Vision Service

Navigate to the Python service:

```bash
cd python_cv_service
```

Activate the virtual environment:

```powershell
..\.venv311\Scripts\Activate.ps1
```

Start FastAPI:

```bash
python -m uvicorn main:app --host 0.0.0.0 --port 8000
```

Python API documentation:

```text
http://localhost:8000/docs
```

## 13. API Documentation

The Python computer vision service exposes a video analysis endpoint.

### Video Analysis

**Endpoint:**

```http
POST /analyze
```

**Content type:**

```text
multipart/form-data
```

**Input:**

| Parameter | Type | Description |
|---|---|---|
| file | Video file | Uploaded cricket video |

**Successful response:**

```text
200 OK
```

The response includes:
- Filename.
- FPS.
- Total video frames.
- Extracted keyframes.
- MediaPipe availability.
- YOLO availability.
- Phase labels.
- Motion scores.
- Pose landmark coordinates.

Swagger documentation is available at:

```text
http://localhost:8000/docs
```

## 14. Docker Deployment

Docker can be used to package the application services and their dependencies for deployment on another computer.

The planned container architecture includes:

- Node.js application container.
- Python computer vision container.
- PostgreSQL database container.
- Docker Compose orchestration.

Docker images can be exported and transferred to another compatible computer.

Example image export:

```bash
docker save -o matchupiq-images.tar IMAGE_NAME
```

Load the exported image on another system:

```bash
docker load -i matchupiq-images.tar
```

The actual Dockerfiles and Compose configuration must be prepared before these deployment commands can be used.

## 15. Current Implementation and Limitations

The Python video-analysis endpoint has been tested successfully with an uploaded cricket video.

The test demonstrated:
- Successful video upload.
- Video frame processing.
- Extraction of eight keyframes.
- MediaPipe pose estimation on selected frames.
- Generation of movement phase labels.
- Return of structured JSON analysis.

Further development is needed in:
- Improving pose detection across all selected frames.
- Validating cricket movement phase classification.
- Reliable player and ball detection.
- Bat and ball tracking.
- Delivery classification.
- Contact and shot-outcome detection.
- Like-for-like player comparison.
- Recommendation validation.
- End-to-end integration of the dashboard with the CV service.

YOLO availability does not by itself confirm successful object detection on every video.

## 16. Future Enhancements

Planned improvements include:

1. Advanced cricket-specific pose analysis.
2. Ball trajectory detection.
3. Bat tracking and contact detection.
4. Bowling delivery classification.
5. Automatic comparison of similar deliveries.
6. Advanced player performance metrics.
7. Personalised training recommendations.
8. Historical performance tracking.
9. Coach and player collaboration.
10. Improved visualisation of batting movements.

## 17. Security Considerations

- Never commit `.env` files.
- Never publish Firebase service-account private keys.
- Keep database passwords private.
- Configure production Firebase authorized domains.
- Use authentication for protected backend operations.
- Restrict production CORS origins.
- Configure secure video upload validation.
- Protect uploaded video storage.

## 18. Conclusion

MatchupIQ aims to bring AI-assisted cricket technique analysis into a practical performance development platform.

By combining computer vision, pose estimation, video processing and structured performance data, the project seeks to help players and coaches understand batting movements and identify opportunities for technical improvement.

The ultimate goal is to make cricket performance analysis more accessible, measurable and data-driven.

---

**MatchupIQ – Turning Cricket Footage into Performance Intelligence.** 🏏
