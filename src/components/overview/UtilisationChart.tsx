// Resource utilisation line chart built with Recharts.
// Renders CPU and memory utilisation over a selected time window.
// CPU is the emphasised series (brand orange); memory stays neutral and uses
// a dashed stroke so the series differ by more than colour.
//
// The chart canvas exposes a text summary through `role="img"` and an
// `aria-label`; the legend below lists the latest readable values.

import {
  LineChart,
  Line,
  ResponsiveContainer,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { formatUtcTime } from '../../utils/time';
import type { UtilisationSample } from '../../lib/mock/types';

interface UtilisationChartProps {
  samples: UtilisationSample[];
  hours: number;
}

interface SamplePoint extends UtilisationSample {
  x: string;
}

function mapSamples(samples: UtilisationSample[]): SamplePoint[] {
  return samples.map((s) => ({ ...s, x: s.timestamp }));
}

export function UtilisationChart({ samples, hours }: UtilisationChartProps) {
  if (samples.length === 0) {
    return null;
  }

  const data = mapSamples(samples);
  const latest = data[data.length - 1];

  const cpuValues = data.map((sample) => sample.cpuPercent);
  const memoryValues = data.map((sample) => sample.memoryPercent);
  const summary =
    `Line chart of CPU and memory utilisation over the last ${hours} hours. ` +
    `CPU ranges from ${Math.min(...cpuValues)}% to ${Math.max(...cpuValues)}%. ` +
    `Memory ranges from ${Math.min(...memoryValues)}% to ${Math.max(...memoryValues)}%. ` +
    `Latest CPU ${latest.cpuPercent}%, memory ${latest.memoryPercent}%. ` +
    'Times are in UTC.';

  const strokeCpu = 'var(--color-chart-primary)';
  const strokeMemory = 'var(--color-chart-secondary)';

  return (
    <div className="utilisation-chart">
      <div
        className="utilisation-chart__canvas"
        role="img"
        aria-label={summary}
      >
        <ResponsiveContainer width="100%" height={220}>
          <LineChart
            data={data}
            margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
          >
            <CartesianGrid
              strokeDasharray="2 3"
              stroke="var(--color-chart-grid)"
              vertical={false}
            />

            <XAxis
              dataKey="x"
              tickFormatter={formatUtcTime}
              tick={{ fontSize: 12, fill: 'var(--color-chart-axis)' }}
              tickMargin={8}
              type="category"
              tickCount={5}
              interval="preserveStartEnd"
              axisLine={{ stroke: 'var(--color-border)' }}
              tickLine={false}
              minTickGap={24}
            />

            <YAxis
              domain={[0, 100]}
              tickFormatter={(value: number) => `${value}%`}
              ticks={[0, 25, 50, 75, 100]}
              tick={{ fontSize: 12, fill: 'var(--color-chart-axis)' }}
              tickMargin={8}
              width={44}
              axisLine={false}
              tickLine={false}
            />

            <Tooltip
              cursor={{ stroke: 'var(--color-border-hover)', strokeWidth: 1 }}
              content={({ active, payload }: any) => {
                if (active && payload && payload.length) {
                  const cpu = payload.find(
                    (p: any) => p.dataKey === 'cpuPercent'
                  );
                  const mem = payload.find(
                    (p: any) => p.dataKey === 'memoryPercent'
                  );
                  return (
                    <div className="utilisation-chart__tooltip">
                      <div className="utilisation-chart__tooltip-time">
                        {formatUtcTime(
                          (cpu ?? mem)?.payload?.timestamp ?? ''
                        )}
                      </div>
                      {cpu && (
                        <div className="utilisation-chart__tooltip-row">
                          <span
                            className="utilisation-chart__tooltip-marker"
                            style={{ backgroundColor: strokeCpu }}
                          />
                          <span>CPU</span>
                          <strong>{cpu.value}%</strong>
                        </div>
                      )}
                      {mem && (
                        <div className="utilisation-chart__tooltip-row">
                          <span
                            className="utilisation-chart__tooltip-marker"
                            style={{ backgroundColor: strokeMemory }}
                          />
                          <span>Memory</span>
                          <strong>{mem.value}%</strong>
                        </div>
                      )}
                    </div>
                  );
                }
                return null;
              }}
            />

            <Line
              type="monotone"
              dataKey="cpuPercent"
              stroke={strokeCpu}
              strokeWidth={2}
              dot={false}
              activeDot={{
                r: 4,
                strokeWidth: 2,
                stroke: 'var(--color-surface)',
              }}
              animationDuration={0}
            />

            <Line
              type="monotone"
              dataKey="memoryPercent"
              stroke={strokeMemory}
              strokeWidth={1.5}
              strokeDasharray="4 3"
              dot={false}
              activeDot={{
                r: 3,
                strokeWidth: 2,
                stroke: 'var(--color-surface)',
              }}
              animationDuration={0}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="utilisation-chart__legend">
        <span className="utilisation-chart__legend-item">
          <span
            className="utilisation-chart__legend-color"
            style={{ backgroundColor: strokeCpu }}
          />
          <span className="utilisation-chart__legend-label">CPU</span>
          <span className="utilisation-chart__legend-value">
            {latest.cpuPercent}%
          </span>
        </span>
        <span className="utilisation-chart__legend-item">
          <span
            className="utilisation-chart__legend-color"
            style={{ backgroundColor: strokeMemory }}
          />
          <span className="utilisation-chart__legend-label">Memory</span>
          <span className="utilisation-chart__legend-value">
            {latest.memoryPercent}%
          </span>
        </span>
      </div>
    </div>
  );
}
