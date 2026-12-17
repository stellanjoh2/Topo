import { ColorControl, Group, Segmented, Slider } from './controls'
import { ASPECTS, defaultParams, type Aspect, type ColorMode, type Params, type ViewMode } from '../types'
import { useStore } from '../store'

type NumericKey = {
  [K in keyof Params]: Params[K] extends number ? K : never
}[keyof Params]

function ParamSlider({
  k,
  label,
  tip,
  min,
  max,
  step,
}: {
  k: NumericKey
  label: string
  tip: string
  min: number
  max: number
  step: number
}) {
  const value = useStore((state) => state.params[k])
  const setParam = useStore((state) => state.setParam)
  return (
    <Slider
      label={label}
      tip={tip}
      value={value}
      min={min}
      max={max}
      step={step}
      onChange={(next) => setParam(k, next)}
      onReset={() => setParam(k, defaultParams[k])}
    />
  )
}

export function Inspector() {
  const presenting = useStore((state) => state.presenting)
  const viewMode = useStore((state) => state.viewMode)
  const setViewMode = useStore((state) => state.setViewMode)
  const aspect = useStore((state) => state.aspect)
  const setAspect = useStore((state) => state.setAspect)
  const invert = useStore((state) => state.params.invert)
  const direction = useStore((state) => state.params.direction)
  const colorMode = useStore((state) => state.params.colorMode)
  const foreground = useStore((state) => state.params.foreground)
  const background = useStore((state) => state.params.background)
  const setParam = useStore((state) => state.setParam)
  const status = useStore((state) => state.status)

  return (
    <aside className="inspector chrome" inert={presenting ? true : undefined}>
      <div className="inspector-body">
        <Group title="Source">
          <Segmented<ViewMode>
            label="View"
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: 'output', label: 'Output' },
              { value: 'heightfield', label: 'Field' },
              { value: 'original', label: 'Source' },
            ]}
          />
          <button
            type="button"
            className="toggle-row"
            aria-pressed={invert}
            title="Flip which tones read as peaks"
            onClick={() => setParam('invert', !invert)}
          >
            <span>Invert height</span>
            <span className="switch" />
          </button>
          {status ? <p className="status">{status}</p> : null}
        </Group>

        <Group title="Heightfield">
          <ParamSlider k="brightness" label="Brightness" tip="Lift or drop the whole elevation field" min={-0.5} max={0.5} step={0.01} />
          <ParamSlider k="contrast" label="Contrast" tip="Separate nearby elevations so contours spread apart" min={0.2} max={2.6} step={0.01} />
          <ParamSlider k="gamma" label="Gamma" tip="Shift detail toward highlights or shadows" min={0.3} max={2.6} step={0.01} />
          <ParamSlider k="blur" label="Blur" tip="Soften the heightfield before contours are traced" min={0} max={12} step={0.1} />
        </Group>

        <Group title="Geometry">
          <ParamSlider k="density" label="Density" tip="How many elevation levels are drawn" min={3} max={36} step={1} />
          <ParamSlider k="lineWidth" label="Line width" tip="Stroke thickness in the artboard, in pixels" min={0.3} max={10} step={0.05} />
          <ParamSlider k="smoothness" label="Smoothness" tip="Round the traced lines without changing their topology" min={0} max={8} step={1} />
        </Group>

        <Group title="Appearance">
          <Segmented<ColorMode>
            label="Line color"
            value={colorMode === 'source' ? 'source' : 'ink'}
            onChange={(value) => setParam('colorMode', value)}
            options={[
              { value: 'ink', label: 'Ink' },
              { value: 'source', label: 'Source' },
            ]}
          />
          {colorMode === 'source' ? (
            <p className="note">Colors stay locked to the picture. The lines move through them.</p>
          ) : (
            <ColorControl
              label="Line"
              value={foreground}
              onChange={(value) => setParam('foreground', value)}
              onReset={() => setParam('foreground', defaultParams.foreground)}
            />
          )}
          <ColorControl
            label="Ground"
            value={background}
            onChange={(value) => setParam('background', value)}
            onReset={() => setParam('background', defaultParams.background)}
          />
        </Group>

        <Group title="Motion">
          <p className="note">Elevation flow. Thresholds drift through the heightfield and fade where the loop wraps.</p>
          <ParamSlider k="speed" label="Speed" tip="How many elevation cycles fit in one loop" min={0} max={2} step={0.01} />
          <Segmented<'1' | '-1'>
            label="Direction"
            value={direction === -1 ? '-1' : '1'}
            onChange={(value) => setParam('direction', value === '-1' ? -1 : 1)}
            options={[
              { value: '1', label: 'Outward' },
              { value: '-1', label: 'Inward' },
            ]}
          />
        </Group>

        <Group title="Composition">
          <Segmented<Aspect>
            label="Aspect"
            value={aspect}
            onChange={setAspect}
            options={(Object.keys(ASPECTS) as Aspect[]).map((key) => ({ value: key, label: key }))}
          />
        </Group>

        <p className="keys">Double-click a label to reset it. Space plays. H presents.</p>
      </div>
    </aside>
  )
}
