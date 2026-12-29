import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';

import { useApp } from '@/context/AppContext';
import type { DailySummary } from '@/types';
import { formatDuration } from '@/utils/format';

interface WeeklyBarChartProps {
  data: DailySummary[];
  height?: number;
  dailyGoalMinutes?: number;
}

export function WeeklyBarChart({
  data,
  height = 170,
  dailyGoalMinutes = 240,
}: WeeklyBarChartProps) {
  const { palette } = useApp();

  if (data.length === 0) {
    return (
      <View style={[styles.emptyBox, { height }]}>
        <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
          No daily usage history recorded yet.
        </Text>
      </View>
    );
  }

  const maxMinutes = Math.max(
    60,
    dailyGoalMinutes,
    ...data.map((d) => d.totalMinutes)
  );
  const chartWidth = 320;
  const topPad = 24;
  const bottomPad = 26;
  const plotHeight = height - topPad - bottomPad;
  const slotWidth = chartWidth / data.length;
  const barWidth = Math.min(28, slotWidth * 0.52);

  return (
    <View style={styles.wrap}>
      <Svg width="100%" height={height} viewBox={`0 0 ${chartWidth} ${height}`}>
        {data.map((item, idx) => {
          const x = idx * slotWidth + (slotWidth - barWidth) / 2;
          const ratio = Math.min(1, item.totalMinutes / maxMinutes);
          const barHeight = Math.max(4, ratio * plotHeight);
          const y = topPad + (plotHeight - barHeight);
          const isToday = item.dayOffset === 0;
          const overGoal = item.totalMinutes > dailyGoalMinutes;
          const fill = overGoal
            ? palette.danger
            : isToday
              ? palette.primary
              : palette.border;

          return (
            <React.Fragment key={item.dateKey}>
              {/* Background track */}
              <Rect
                x={x}
                y={topPad}
                width={barWidth}
                height={plotHeight}
                rx={barWidth / 2}
                fill={palette.surface}
              />
              {/* Actual usage bar */}
              <Rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                rx={barWidth / 2}
                fill={fill}
              />
              {/* Value label */}
              {item.totalMinutes > 0 ? (
                <SvgText
                  x={x + barWidth / 2}
                  y={Math.max(12, y - 6)}
                  fontSize="9"
                  fontWeight="600"
                  fill={isToday ? palette.text : palette.textSecondary}
                  textAnchor="middle">
                  {formatDuration(item.totalMinutes)}
                </SvgText>
              ) : null}
              {/* Day label */}
              <SvgText
                x={x + barWidth / 2}
                y={height - 8}
                fontSize="10"
                fontWeight={isToday ? '700' : '500'}
                fill={isToday ? palette.primary : palette.textSecondary}
                textAnchor="middle">
                {item.label}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    paddingTop: 4,
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
  },
});
