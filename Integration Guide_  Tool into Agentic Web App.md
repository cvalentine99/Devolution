# Integration Guide: `usdr-dm-create` Tool into Agentic Web App

The `usdr-dm-create` tool, a command-line utility for Software Defined Radio (SDR) tasks, can be seamlessly integrated into your existing high-performance Flask/Celery/Redis architecture. This integration will leverage the asynchronous processing capabilities of Celery to execute the long-running SDR tasks without blocking the web server.

## 1. Integration Strategy Overview

The integration follows the established pattern of your application:

| Component | Role in Integration |
| :--- | :--- |
| **Flask API (Gunicorn)** | Receives the user's request (e.g., "Start Recording") via a REST endpoint, validates parameters, and **offloads the task** to Celery. |
| **Celery Worker** | Executes the `usdr-dm-create` command using Python's `subprocess` module. This is where the actual SDR operation (recording or transmission) takes place. |
| **Redis** | Acts as the message broker for the task queue and the result backend for storing the task status and final output path. |
| **Frontend (React)** | Polls the Flask API for the job status and, upon completion, receives the path to the recorded data file. |

## 2. Implementation Steps

### Step 2.1: Tool Installation (Prerequisite)

Before integration, the `usdr-tools` package, which contains `usdr-dm-create`, must be installed on the server.

```bash
# Install the usdr-tools package (assuming it's available via a repository or build process)
# Based on the documentation, this is a necessary first step.
sudo apt install usdr-tools 
# OR, if building from source, follow the instructions in the usdr-tools documentation.
```

### Step 2.2: Update the Celery Task (`tasks.py`)

You will create a new Celery task that is responsible for constructing and executing the `usdr-dm-create` command. We will use Python's `subprocess.run` to execute the external command.

In your `/opt/sdr-app/tasks.py` file, add the following task:

```python
import subprocess
import os
from celery_app import app
# ... other imports (cupy, numpy, etc.)

# Define the directory where recorded files will be saved
RECORDING_DIR = '/opt/sdr-app/recordings'
os.makedirs(RECORDING_DIR, exist_ok=True)

@app.task(bind=True)
def record_sdr_signal(self, sample_rate, duration_blocks, rx_filename_base, device_params=None):
    """
    Executes the usdr-dm-create tool to record an SDR signal.
    
    :param sample_rate: Sample rate in Hz (e.g., '50e6').
    :param duration_blocks: Number of data blocks to receive (-c option).
    :param rx_filename_base: Base name for the output file.
    :param device_params: Optional device parameters (-D option).
    :return: The absolute path to the recorded file.
    """
    
    # 1. Construct the output file path
    job_id = self.request.id
    output_file = os.path.join(RECORDING_DIR, f"{rx_filename_base}_{job_id}.dat")
    
    # 2. Build the command list
    command = [
        'usdr-dm-create',
        '-f', output_file,              # Output file for RX data recording
        '-r', str(sample_rate),         # Sample rate
        '-c', str(duration_blocks),     # Number of data blocks to receive
        '-F', 'cf32',                   # Data format (using cf32 for float compatibility)
        # Add other necessary options here (e.g., -C for channel mask)
    ]
    
    if device_params:
        command.extend(['-D', device_params])
        
    # 3. Execute the command
    try:
        # Run the command and wait for it to complete
        result = subprocess.run(
            command,
            check=True,  # Raise an exception for non-zero exit codes
            capture_output=True,
            text=True
        )
        
        # Log the output for debugging
        print(f"usdr-dm-create stdout: {result.stdout}")
        print(f"usdr-dm-create stderr: {result.stderr}")
        
        # 4. Return the path to the recorded file
        return {"status": "SUCCESS", "file_path": output_file}
        
    except subprocess.CalledProcessError as e:
        # Handle errors during command execution
        print(f"usdr-dm-create failed with error: {e.stderr}")
        self.update_state(state='FAILURE', meta={'exc': e.stderr})
        raise
    except FileNotFoundError:
        # Handle case where usdr-dm-create is not installed
        error_msg = "usdr-dm-create command not found. Ensure usdr-tools is installed."
        self.update_state(state='FAILURE', meta={'exc': error_msg})
        raise Exception(error_msg)

```

### Step 2.3: Create the Flask API Endpoint (`app.py`)

Modify your `/opt/sdr-app/app.py` to include a new endpoint that accepts the necessary parameters and triggers the Celery task.

```python
# ... other imports (Flask, request, jsonify, celery_app, tasks)

@app.route('/api/sdr/record', methods=['POST'])
def start_sdr_recording():
    """
    Initiates an asynchronous SDR recording task.
    """
    data = request.get_json()
    
    # Basic input validation
    try:
        sample_rate = data['sample_rate']
        duration_blocks = int(data['duration_blocks'])
        rx_filename_base = data.get('filename', 'sdr_recording')
    except (KeyError, ValueError):
        return jsonify({"error": "Missing or invalid required parameters (sample_rate, duration_blocks)."}), 400

    device_params = data.get('device_params')
    
    # Offload the task to the Celery worker
    job = tasks.record_sdr_signal.delay(
        sample_rate=sample_rate, 
        duration_blocks=duration_blocks, 
        rx_filename_base=rx_filename_base,
        device_params=device_params
    )
    
    # Instantly return a task ID to the client
    return jsonify({
        "job_id": job.id, 
        "status_url": f"/api/jobs/{job.id}"
    }), 202

# You can reuse the existing /api/jobs/<job_id> endpoint to check the status
# and retrieve the final result (which will contain the file_path).
```

## 3. Execution Flow

1.  **Client Request:** The frontend sends a `POST` request to `/api/sdr/record` with a JSON body:
    ```json
    {
      "sample_rate": "50e6",
      "duration_blocks": 1000,
      "filename": "test_capture"
    }
    ```
2.  **Flask Offloads:** The Flask app validates the input and calls `tasks.record_sdr_signal.delay(...)`, which immediately returns a `job_id` to the client.
3.  **Celery Executes:** A Celery worker picks up the task and executes the command:
    ```bash
    usdr-dm-create -f /opt/sdr-app/recordings/test_capture_<job_id>.dat -r 50e6 -c 1000 -F cf32
    ```
4.  **Client Polls:** The frontend periodically polls `/api/jobs/<job_id>`.
5.  **Completion:** Once the recording is finished, the Celery task returns the file path. The `/api/jobs/<job_id>` endpoint will return:
    ```json
    {
      "job_id": "...",
      "state": "SUCCESS",
      "result": {
        "status": "SUCCESS",
        "file_path": "/opt/sdr-app/recordings/test_capture_<job_id>.dat"
      }
    }
    ```
6.  **Data Access:** The frontend can now use the `file_path` to inform the user where the data is stored, or trigger a separate API endpoint to download the file.

This approach ensures that the SDR operation, which is a long-running, blocking command-line process, is completely isolated from your web server, maintaining the responsiveness and stability of your application.

***
**Reference:**
[1] https://docs.wsdr.io/software/usdr_dm_create.html#usdr-dm-create-tool "usdr_dm_create tool — WSDR documentation"
***
