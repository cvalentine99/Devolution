"""
Celery Tasks - GPU-Accelerated SDR Processing
Implements the core GPU-native signal processing pipeline
"""

from celery_app import app
import numpy as np
import cupy  # GPU-accelerated NumPy
import cupyx.scipy.signal  # GPU-accelerated SciPy Signal
import redis
import os
import subprocess

# Directory used to persist SDR recordings triggered from the API
RECORDING_DIR = os.environ.get('SDR_RECORDING_DIR', '/opt/sdr-app/recordings')
os.makedirs(RECORDING_DIR, exist_ok=True)

# Connect to Redis for publishing results
redis_client = redis.Redis()


@app.task(bind=True)
def record_sdr_signal(self, sample_rate, duration_blocks, rx_filename_base, device_params=None):
    """Invoke the usdr capture tool asynchronously via Celery."""

    job_id = self.request.id
    output_file = os.path.join(RECORDING_DIR, f"{rx_filename_base}_{job_id}.dat")

    command = [
        'usdr-dm-create',
        '-f', output_file,
        '-r', str(sample_rate),
        '-c', str(duration_blocks),
        '-F', 'cf32'
    ]

    if device_params:
        command.extend(['-D', device_params])

    try:
        result = subprocess.run(
            command,
            capture_output=True,
            text=True,
            check=True
        )

        return {
            "status": "SUCCESS",
            "file_path": output_file,
            "stdout": result.stdout,
            "stderr": result.stderr,
            "command": ' '.join(command)
        }

    except subprocess.CalledProcessError as exc:
        error_details = exc.stderr or str(exc)
        self.update_state(state='FAILURE', meta={'exc': error_details})
        raise
    except FileNotFoundError:
        error_msg = "usdr-dm-create command not found. Ensure usdr-tools is installed."
        self.update_state(state='FAILURE', meta={'exc': error_msg})
        raise FileNotFoundError(error_msg)

@app.task(bind=True)
def process_sdr_file(self, filepath):
    """
    The core GPU-accelerated processing pipeline.
    Executes inside a Celery worker.

    Args:
        filepath: Path to the I/Q data file

    Returns:
        Success message or error
    """
    job_id = self.request.id
    channel_name = f"job:{job_id}"

    try:
        # Update task state
        self.update_state(state='PROGRESS', meta={'status': 'Loading file'})

        # --- Workflow Step 1: Load Data (CPU -> RAM) ---
        # The 128GB RAM acts as a massive staging buffer
        iq_data_cpu = np.fromfile(filepath, dtype=np.complex64)

        self.update_state(state='PROGRESS', meta={'status': 'Transferring to GPU'})

        # --- Workflow Step 2: Transfer (CPU RAM -> GPU VRAM) ---
        # **MANDATE ENFORCED**: Explicitly cast to complex64
        iq_data_gpu = cupy.asarray(iq_data_cpu, dtype=cupy.complex64)
        del iq_data_cpu  # Free 128GB RAM buffer immediately

        self.update_state(state='PROGRESS', meta={'status': 'Computing spectrogram'})

        # --- Workflow Step 3: GPU-Native Spectrogram ---
        # **DO NOT USE** scipy.signal.spectrogram (CPU-bound)
        # This entire operation runs on the 4090's CUDA cores
        f, t, Sxx_gpu = cupyx.scipy.signal.spectrogram(
            iq_data_gpu,
            fs=2048e3,  # Example sample rate (2.048 MHz)
            nperseg=1024,
            noverlap=256,
            nfft=1024,
            scaling='density'
        )

        self.update_state(state='PROGRESS', meta={'status': 'Streaming results'})

        # --- Workflow Step 4: Stream Results (GPU -> CPU -> Redis) ---
        # Iterate over the spectrogram's time chunks
        for i in range(Sxx_gpu.shape[1]):
            # cupy.asnumpy() copies one column from VRAM to CPU RAM
            chunk = cupy.asnumpy(Sxx_gpu[:, i])

            # Publish the binary data to the Redis channel
            # The WebSocket server is subscribed to this
            redis_client.publish(channel_name, chunk.tobytes())

        # Send completion signal
        redis_client.publish(channel_name, b'__COMPLETE__')

        # Clean up the processed file
        os.remove(filepath)

        return {
            "status": "SUCCESS",
            "message": f"Processed {Sxx_gpu.shape[1]} time chunks",
            "shape": Sxx_gpu.shape
        }

    except Exception as e:
        # Handle errors and report failure
        error_msg = f"ERROR: {str(e)}"
        redis_client.publish(channel_name, f"__ERROR__:{error_msg}".encode('utf-8'))
        return {"status": "ERROR", "message": error_msg}

@app.task
def test_gpu():
    """
    Simple test task to verify GPU is accessible
    """
    try:
        import cupy as cp
        # Test GPU allocation
        x = cp.array([1, 2, 3])
        y = x * 2
        return {"status": "GPU available", "result": y.tolist()}
    except Exception as e:
        return {"status": "GPU unavailable", "error": str(e)}
