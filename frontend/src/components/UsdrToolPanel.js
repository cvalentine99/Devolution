import React, { useState } from 'react';
import { runUsdrTool } from '../utils/api';

const defaultForm = {
  inputPath: '',
  outputPath: '',
  bandPlan: 'auto',
  extraFlags: '',
};

const UsdrToolPanel = () => {
  const [form, setForm] = useState(defaultForm);
  const [isRunning, setIsRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsRunning(true);
    setError('');
    try {
      const payload = {
        input_path: form.inputPath,
        output_path: form.outputPath,
        band_plan: form.bandPlan,
        extra_flags: form.extraFlags
          .split(' ')
          .map((flag) => flag.trim())
          .filter(Boolean),
      };
      const response = await runUsdrTool(payload);
      setResult(response);
    } catch (err) {
      setError(err.message ?? 'Tool execution failed');
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="card">
      <p className="muted">
        Wraps the <code>usdr_dm_create</code> CLI so you can manage capture metadata without leaving the dashboard.
      </p>
      <form className="tool-form" onSubmit={handleSubmit}>
        <label className="form-label" htmlFor="input-path">
          Input Path
        </label>
        <input
          id="input-path"
          name="inputPath"
          className="form-input"
          placeholder="/data/captures/band_recording.iq"
          value={form.inputPath}
          onChange={handleChange}
          required
        />

        <label className="form-label" htmlFor="output-path">
          Output Path
        </label>
        <input
          id="output-path"
          name="outputPath"
          className="form-input"
          placeholder="/data/manifests/band_recording.json"
          value={form.outputPath}
          onChange={handleChange}
          required
        />

        <label className="form-label" htmlFor="band-plan">
          Band Plan
        </label>
        <select
          id="band-plan"
          name="bandPlan"
          className="form-input"
          value={form.bandPlan}
          onChange={handleChange}
        >
          <option value="auto">Auto Detect</option>
          <option value="ntia">NTIA</option>
          <option value="fcc">FCC</option>
        </select>

        <label className="form-label" htmlFor="extra-flags">
          Extra Flags (space separated)
        </label>
        <input
          id="extra-flags"
          name="extraFlags"
          className="form-input"
          placeholder="--skip-validation --verbose"
          value={form.extraFlags}
          onChange={handleChange}
        />

        <button className="btn" type="submit" disabled={isRunning}>
          {isRunning ? 'Running…' : 'Run usdr_dm_create'}
        </button>
        {error && <p className="form-error">{error}</p>}
      </form>

      {result && (
        <div className="tool-result">
          <h3>Last Run</h3>
          <pre>{JSON.stringify(result, null, 2)}</pre>
        </div>
      )}
    </div>
  );
};

export default UsdrToolPanel;
