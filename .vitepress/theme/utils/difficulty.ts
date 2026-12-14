export interface DifficultyBadge {
  label: string
  color: string
  bg: string
  border: string
}

export function getDifficultyBadge(
  rating: number | null | undefined,
  difficulty?: string
): DifficultyBadge {
  if (typeof rating === 'number' && !Number.isNaN(rating)) {
    const label = `*${rating}`
    if (rating < 1200) {
      return {
        label,
        color: '#cbd5e1',
        bg: 'rgba(148, 163, 184, 0.14)',
        border: 'rgba(148, 163, 184, 0.3)'
      }
    }
    if (rating < 1400) {
      return {
        label,
        color: '#4ade80',
        bg: 'rgba(34, 197, 94, 0.14)',
        border: 'rgba(74, 222, 128, 0.34)'
      }
    }
    if (rating < 1600) {
      return {
        label,
        color: '#22d3ee',
        bg: 'rgba(6, 182, 212, 0.14)',
        border: 'rgba(34, 211, 238, 0.34)'
      }
    }
    if (rating < 1900) {
      return {
        label,
        color: '#60a5fa',
        bg: 'rgba(59, 130, 246, 0.16)',
        border: 'rgba(96, 165, 250, 0.38)'
      }
    }
    if (rating < 2100) {
      return {
        label,
        color: '#c084fc',
        bg: 'rgba(168, 85, 247, 0.16)',
        border: 'rgba(192, 132, 252, 0.38)'
      }
    }
    if (rating < 2400) {
      return {
        label,
        color: '#fbbf24',
        bg: 'rgba(245, 158, 11, 0.16)',
        border: 'rgba(251, 191, 36, 0.38)'
      }
    }
    return {
      label,
      color: '#f87171',
      bg: 'rgba(239, 68, 68, 0.16)',
      border: 'rgba(248, 113, 113, 0.4)'
    }
  }

  const diff = (difficulty || '').trim()
  if (!diff) {
    return {
      label: '未评级',
      color: '#94a3b8',
      bg: 'rgba(148, 163, 184, 0.12)',
      border: 'rgba(148, 163, 184, 0.25)'
    }
  }

  if (diff.includes('入门')) {
    return {
      label: diff,
      color: '#f87171',
      bg: 'rgba(239, 68, 68, 0.14)',
      border: 'rgba(248, 113, 113, 0.34)'
    }
  }
  if (diff === '普及-') {
    return {
      label: diff,
      color: '#fb923c',
      bg: 'rgba(249, 115, 22, 0.14)',
      border: 'rgba(251, 146, 60, 0.34)'
    }
  }
  if (diff.includes('普及/提高')) {
    return {
      label: diff,
      color: '#facc15',
      bg: 'rgba(234, 179, 8, 0.14)',
      border: 'rgba(250, 204, 21, 0.34)'
    }
  }
  if (diff.includes('普及+/提高')) {
    return {
      label: diff,
      color: '#4ade80',
      bg: 'rgba(34, 197, 94, 0.14)',
      border: 'rgba(74, 222, 128, 0.34)'
    }
  }
  if (diff.includes('提高+/省选')) {
    return {
      label: diff,
      color: '#60a5fa',
      bg: 'rgba(59, 130, 246, 0.16)',
      border: 'rgba(96, 165, 250, 0.36)'
    }
  }
  if (diff.includes('省选')) {
    return {
      label: diff,
      color: '#c084fc',
      bg: 'rgba(168, 85, 247, 0.16)',
      border: 'rgba(192, 132, 252, 0.36)'
    }
  }
  if (diff.includes('NOI')) {
    return {
      label: diff,
      color: '#e2e8f0',
      bg: 'rgba(15, 23, 42, 0.72)',
      border: 'rgba(148, 163, 184, 0.45)'
    }
  }

  return {
    label: diff,
    color: '#7dd3fc',
    bg: 'rgba(56, 189, 248, 0.12)',
    border: 'rgba(125, 211, 252, 0.3)'
  }
}
