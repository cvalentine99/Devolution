# Devolution - GPU-Accelerated SDR Analysis Platform

A high-performance, web-based Software Defined Radio (SDR) analysis platform leveraging GPU acceleration for real-time signal processing and visualization.

## 🎯 Project Overview

Devolution is a full-stack web application designed to transform high-end hardware (Intel i9-14900K, 128GB RAM, NVIDIA RTX 4090) into a powerful SDR analysis workstation. The platform provides:

- **Real-time signal processing** using GPU-accelerated DSP algorithms
- **Interactive visualization** with WebGL-based rendering
- **ML-powered inference** for radio frequency machine learning (RFML)
- **Scalable architecture** handling millions of data points in real-time

## 🏗️ Architecture

### Hardware-Optimized Design

The system leverages a "GPU-to-GPU" pipeline:

1. **Server-Side GPU (NVIDIA 4090)**: Processes SDR signals using CuPy and CUDA
2. **Client-Side GPU (WebGL)**: Renders visualizations using Deck.gl
3. **128GB RAM**: Acts as high-speed staging buffer for multi-GB I/Q files
4. **24-Core i9-14900K**: Powers 49 parallel web workers for maximum API throughput

### Technology Stack

#### Backend
- **Web Server**: Nginx (reverse proxy)
- **Application Server**: Gunicorn (49 workers) + Flask
- **Task Queue**: Celery (4 compute workers) + Redis
- **GPU Computing**: CuPy, cupyx.scipy.signal
- **AI Inference**: NVIDIA Triton Inference Server
- **Real-time Streaming**: WebSocket + Redis Pub/Sub

#### Frontend
- **Framework**: React.js (SPA)
- **Visualization**: Deck.gl (WebGL), SigPlot, D3.js
- **Communication**: REST API + WebSocket

## 🚀 Key Features

### 1. Asymmetric Process Architecture
- **49 Gunicorn workers**: Handle API requests and file uploads
- **4 Celery workers**: Execute GPU-bound compute tasks
- Prevents GPU contention while maintaining API responsiveness

### 2. Real-Time Data Streaming
- WebSocket connections for live spectrogram updates
- Redis Pub/Sub bus for inter-process communication
- Chunk-based streaming from GPU to client

### 3. Zero-Copy GPU Pipeline
- Data stays in GPU VRAM throughout processing
- CUDA shared memory for Triton inference
- Minimizes PCIe bus traffic

### 4. Float32 Precision Mandate
- Optimized for RTX 4090's consumer architecture
- 20-40x speedup over CPU-based processing
- All operations use float32/complex64

### 5. USDR Tooling Integration
- HTTP adapter around `usdr-dm-create` to manage capture manifests from the UI
- Configurable timeout via `USDR_TOOL_TIMEOUT`
- Asynchronous `/api/sdr/record` endpoint that offloads SDR capture jobs to Celery and returns a job ID immediately

## 📁 Project Structure

```
Devolution/
├── backend/
│   ├── app.py                 # Flask application (API endpoints)
│   ├── celery_app.py          # Celery configuration
│   ├── tasks.py               # GPU-accelerated processing tasks
│   ├── websocket_server.py    # Real-time streaming server
│   └── requirements.txt       # Python dependencies
├── frontend/
│   ├── src/
│   │   ├── components/        # React components
│   │   ├── hooks/             # Custom React hooks
│   │   └── App.js
│   └── package.json
├── config/
│   ├── nginx/
│   │   └── sdr-app.conf       # Nginx configuration
│   └── systemd/
│       ├── gunicorn.service   # Web server service
│       ├── celery.service     # Compute worker service
│       └── websocket.service  # Streaming server service
└── docs/
    └── implementation-guide.md # Detailed build instructions
```

## 🔧 Installation

### Prerequisites

- Ubuntu 24.04 Server
- Intel i9-14900K (24 cores)
- 128GB DDR5 RAM
- NVIDIA RTX 4090 GPU
- CUDA Toolkit 12.8

### Quick Start

1. **System Setup**
```bash
sudo apt update && sudo apt upgrade -y
```

2. **Install NVIDIA Drivers and CUDA**
```bash
wget https://developer.download.nvidia.com/compute/cuda/repos/ubuntu2404/x86_64/cuda-keyring_1.1-1_all.deb
sudo dpkg -i cuda-keyring_1.1-1_all.deb
sudo apt-get update
sudo apt-get -y install cuda-toolkit-12-8
```

3. **Setup Python Environment**
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

4. **Install Frontend Dependencies**
```bash
cd frontend
npm install
npm run build
```

5. **Configure Services**
```bash
sudo cp config/systemd/*.service /etc/systemd/system/
sudo cp config/nginx/sdr-app.conf /etc/nginx/sites-available/
sudo ln -s /etc/nginx/sites-available/sdr-app.conf /etc/nginx/sites-enabled/
sudo systemctl daemon-reload
sudo systemctl enable --now gunicorn celery websocket nginx
```

## 📊 Performance Characteristics

| Component | Role | Workers | Optimization |
|-----------|------|---------|--------------|
| Gunicorn | API/Upload | 49 | High-throughput I/O |
| Celery | GPU Compute | 4 | Sequential GPU access |
| WebSocket | Streaming | 1 | Async event loop |

### Expected Speedups
- **FFT Operations**: 20-40x faster than CPU
- **Spectrogram Generation**: Real-time for multi-GB files
- **ML Inference**: < 10ms latency with zero-copy pipeline

## 🎮 Usage

1. **Upload SDR File**: POST to `/api/jobs` with I/Q data file
2. **Receive Job ID**: Backend returns job identifier
3. **Connect WebSocket**: Open `ws://server/ws/jobs/{job_id}`
4. **Stream Results**: Receive real-time spectrogram chunks
5. **View Visualization**: Deck.gl renders on client GPU

## 🔬 Technical Highlights

### GPU Processing Pipeline
```
I/Q File (Disk) →
  NumPy Load (128GB RAM) →
    CuPy Transfer (4090 VRAM) →
      GPU FFT/STFT →
        Triton Inference (optional) →
          Redis Pub/Sub →
            WebSocket →
              Deck.gl (Client GPU)
```

### Tool Adapters
- `POST /api/tools/usdr-dm-create` wraps the CLI described in the [WSRD docs](https://docs.wsdr.io/software/usdr_dm_create.html) so front-end operators can create dataset manifests remotely.
- `POST /api/sdr/record` validates `sample_rate` and `duration_blocks`, then delegates execution of `usdr-dm-create` to Celery (`record_sdr_signal`). Poll `/api/jobs/{job_id}` to retrieve completion state and the path to the generated capture file.

### Library Equivalence
| Task | CPU Library | GPU Library |
|------|-------------|-------------|
| Arrays | numpy | cupy |
| FFT | numpy.fft | cupy.fft |
| Spectrogram | scipy.signal | cupyx.scipy.signal |
| Dataframes | pandas | cudf (RAPIDS) |

## 🤝 Contributing

This project is based on a comprehensive architectural blueprint for GPU-accelerated SDR analysis. Contributions should maintain:

- GPU-first processing approach
- Float32 precision mandate
- Decoupled service architecture
- Zero-copy data flow where possible

## 📄 License

[Add your license here]

## 🔗 References

- NVIDIA CUDA Toolkit: https://developer.nvidia.com/cuda-toolkit
- CuPy Documentation: https://docs.cupy.dev/
- NVIDIA Triton: https://developer.nvidia.com/triton-inference-server
- Deck.gl: https://deck.gl/

## 📞 Support

For issues and questions, please open a GitHub issue.

---

**Built for maximum performance on high-end hardware. CPU is for orchestration, GPU is for computation.**
