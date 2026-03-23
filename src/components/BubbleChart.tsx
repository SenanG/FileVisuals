import React, { useEffect, useRef, useState, useCallback } from 'react'
import * as d3 from 'd3'
import type { BubbleData } from '../types'

interface BubbleChartProps {
  data: BubbleData[]
  selectedCategory: string | null
  onSelect: (name: string | null) => void
  width: number
  height: number
}

const CATEGORY_COLORS: Record<string, { inner: string; outer: string; stroke: string }> = {
  School:          { inner: '#E0C898', outer: '#A0844E', stroke: '#C8A860' },
  'Tax & Finance': { inner: '#8CCEC0', outer: '#469C8C', stroke: '#5AB0A0' },
  Career:          { inner: '#E0CC88', outer: '#A0884A', stroke: '#C8AA60' },
  Stella:          { inner: '#F0B4B4', outer: '#B06868', stroke: '#D08080' },
  Presentations:   { inner: '#A8B4E0', outer: '#5870B0', stroke: '#7890C8' },
  Code:            { inner: '#A2C8E2', outer: '#5088BC', stroke: '#6AA8D0' },
  Personal:        { inner: '#C4B0E0', outer: '#8060B8', stroke: '#A080D0' },
  Work:            { inner: '#9EC8A6', outer: '#56906A', stroke: '#70A880' },
  Other:           { inner: '#C8C4B8', outer: '#888078', stroke: '#A8A098' },
}

interface SimNode extends d3.SimulationNodeDatum {
  name: string
  fileCount: number
  radius: number
  color: { inner: string; outer: string; stroke: string }
}

function computeRadius(fileCount: number, maxCount: number): number {
  const BASE_SCALE = 95 / Math.sqrt(maxCount)
  const r = BASE_SCALE * Math.sqrt(fileCount)
  return Math.max(30, Math.min(95, r))
}

function runSimulation(
  nodes: SimNode[],
  width: number,
  height: number
): SimNode[] {
  const MARGIN = 30

  const sim = d3
    .forceSimulation<SimNode>(nodes)
    .force('charge', d3.forceManyBody().strength(5))
    .force('center', d3.forceCenter(width / 2, height / 2).strength(0.12))
    .force('collide', d3.forceCollide<SimNode>().radius((d) => d.radius + 8).strength(1).iterations(5))
    .force('x', d3.forceX(width / 2).strength(0.06))
    .force('y', d3.forceY(height / 2).strength(0.06))
    // Boundary repulsion force
    .force('boundary', () => {
      for (const n of nodes) {
        const nx = n.x ?? width / 2
        const ny = n.y ?? height / 2
        const minX = n.radius + MARGIN
        const maxX = width - n.radius - MARGIN
        const minY = n.radius + MARGIN
        const maxY = height - n.radius - MARGIN
        if (nx < minX) n.vx = (n.vx ?? 0) + (minX - nx) * 0.2
        if (nx > maxX) n.vx = (n.vx ?? 0) + (maxX - nx) * 0.2
        if (ny < minY) n.vy = (n.vy ?? 0) + (minY - ny) * 0.2
        if (ny > maxY) n.vy = (n.vy ?? 0) + (maxY - ny) * 0.2
      }
    })
    .stop()

  for (let i = 0; i < 400; i++) sim.tick()

  // Final hard clamp
  for (const n of nodes) {
    n.x = Math.max(n.radius + MARGIN, Math.min(width - n.radius - MARGIN, n.x ?? width / 2))
    n.y = Math.max(n.radius + MARGIN, Math.min(height - n.radius - MARGIN, n.y ?? height / 2))
  }

  return nodes
}

export function BubbleChart({
  data,
  selectedCategory,
  onSelect,
  width,
  height,
}: BubbleChartProps): React.ReactElement {
  const svgRef = useRef<SVGSVGElement>(null)
  const [nodes, setNodes] = useState<SimNode[]>([])
  const [tooltip, setTooltip] = useState<{ x: number; y: number; name: string; count: number } | null>(null)
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null)

  // Build and run simulation when data/size changes
  useEffect(() => {
    if (data.length === 0 || width === 0 || height === 0) return

    const maxCount = Math.max(...data.map((d) => d.fileCount), 1)

    const initialNodes: SimNode[] = data.map((d) => ({
      name: d.name,
      fileCount: d.fileCount,
      radius: computeRadius(d.fileCount, maxCount),
      color: CATEGORY_COLORS[d.name] ?? CATEGORY_COLORS.Other,
    }))

    try {
      const positioned = runSimulation(initialNodes, width, height)
      setNodes(positioned)
    } catch {
      // Fallback: grid layout
      const cols = Math.ceil(Math.sqrt(initialNodes.length))
      const cellW = width / cols
      const cellH = height / Math.ceil(initialNodes.length / cols)
      initialNodes.forEach((n, i) => {
        n.x = cellW * (i % cols) + cellW / 2
        n.y = cellH * Math.floor(i / cols) + cellH / 2
      })
      setNodes(initialNodes)
    }
  }, [data, width, height])

  function handleClick(name: string): void {
    setTooltip(null)
    if (selectedCategory === name) {
      onSelect(null)
    } else {
      onSelect(name)
    }
  }

  if (nodes.length === 0) {
    return (
      <svg ref={svgRef} width={width} height={height}>
        <text x={width / 2} y={height / 2} textAnchor="middle" fill="#B8B4AE" fontSize="14" fontFamily="DM Sans">
          No data to display
        </text>
      </svg>
    )
  }

  return (
    <div className="relative">
      <svg
        ref={svgRef}
        width={width}
        height={height}
        role="list"
        aria-label="Corpus category bubble chart"
      >
        <defs>
          {nodes.map((n) => (
            <radialGradient
              key={`grad-${n.name}`}
              id={`grad-${n.name.replace(/[^a-z]/gi, '-')}`}
              cx="35%"
              cy="35%"
              r="65%"
            >
              <stop offset="0%" stopColor={n.color.inner} />
              <stop offset="100%" stopColor={n.color.outer} />
            </radialGradient>
          ))}
          {/* Selected glow filter */}
          <filter id="glow">
            <feGaussianBlur stdDeviation="4" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {nodes.map((n) => {
          const isSelected = selectedCategory === n.name
          const isHovered = hoveredCategory === n.name
          const isDimmed = selectedCategory !== null && !isSelected
          const gradId = `grad-${n.name.replace(/[^a-z]/gi, '-')}`
          const showText = n.radius > 34

          return (
            <g
              key={n.name}
              transform={`translate(${n.x ?? 0}, ${n.y ?? 0})`}
              role="button"
              tabIndex={0}
              aria-label={`${n.name}: ${n.fileCount} files`}
              aria-pressed={isSelected}
              onClick={() => handleClick(n.name)}
              onKeyDown={(e) => e.key === 'Enter' && handleClick(n.name)}
              onMouseEnter={() => {
                setHoveredCategory(n.name)
                if (!isSelected) {
                  setTooltip({
                    x: n.x ?? 0,
                    y: (n.y ?? 0) - n.radius - 12,
                    name: n.name,
                    count: n.fileCount,
                  })
                }
              }}
              onMouseLeave={() => {
                setHoveredCategory(null)
                setTooltip(null)
              }}
              style={{
                cursor: 'pointer',
                opacity: isDimmed ? 0.55 : 1,
                transition: 'opacity 200ms ease-in-out',
                outline: 'none',
              }}
            >
              {/* Outer glow ring for selected */}
              {isSelected && (
                <circle
                  r={n.radius + 5}
                  fill="none"
                  stroke={n.color.stroke}
                  strokeWidth={2}
                  opacity={0.5}
                  filter="url(#glow)"
                />
              )}

              {/* Main bubble */}
              <circle
                r={n.radius}
                fill={`url(#${gradId})`}
                stroke={n.color.stroke}
                strokeWidth={isSelected || isHovered ? 2 : 0.5}
                style={{
                  transform: isHovered && !isSelected ? 'scale(1.04)' : 'scale(1)',
                  transformOrigin: '0 0',
                  transition: 'transform 200ms ease-in-out, stroke-width 150ms ease',
                }}
              />

              {/* Label */}
              {showText && (
                <>
                  <text
                    textAnchor="middle"
                    dy="-0.3em"
                    fontSize={n.radius > 60 ? 15 : n.radius > 45 ? 13 : 11}
                    fontFamily="Syne, sans-serif"
                    fontWeight="700"
                    fill="#1A1814"
                    style={{ pointerEvents: 'none', userSelect: 'none' }}
                  >
                    {n.name}
                  </text>
                  <text
                    textAnchor="middle"
                    dy="1.1em"
                    fontSize={n.radius > 60 ? 12 : 10}
                    fontFamily="DM Sans, sans-serif"
                    fontWeight="400"
                    fill="#1A1814"
                    opacity={0.6}
                    style={{ pointerEvents: 'none', userSelect: 'none' }}
                  >
                    {n.fileCount.toLocaleString()} files
                  </text>
                </>
              )}
            </g>
          )
        })}

        {/* Tooltip */}
        {tooltip && (
          <g transform={`translate(${tooltip.x}, ${tooltip.y})`} style={{ pointerEvents: 'none' }}>
            <rect
              x={-60}
              y={-26}
              width={120}
              height={28}
              rx={6}
              fill="#1A1814"
              opacity={0.85}
            />
            <text
              textAnchor="middle"
              dy="-0.3em"
              fontSize={11}
              fontFamily="DM Sans, sans-serif"
              fill="#F3F1EC"
            >
              {tooltip.name}
            </text>
            <text
              textAnchor="middle"
              dy="0.9em"
              fontSize={10}
              fontFamily="DM Sans, sans-serif"
              fill="#B8B4AE"
            >
              {tooltip.count.toLocaleString()} files
            </text>
          </g>
        )}
      </svg>
    </div>
  )
}
