import { Ionicons } from '@expo/vector-icons'
import { useRef } from 'react'
import { Text, TouchableOpacity } from 'react-native'
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable'
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated'

type IconName = React.ComponentProps<typeof Ionicons>['name']

export type SwipeAction = {
  label?: string
  icon?: IconName
  color: string
  textColor?: string
  onPress: () => void
}

type Props = {
  actions: SwipeAction[]
  children: React.ReactNode
  marginBottom?: number
}

// Lays out the buttons, and keeps them invisible until the row starts to move.
// They sit right behind the row, so otherwise their colour tints its corners
function SwipeButtons({
  progress,
  marginBottom,
  children,
}: {
  progress: SharedValue<number>
  marginBottom: number
  children: React.ReactNode
}) {
  const visibility = useAnimatedStyle(() => ({ opacity: progress.value > 0 ? 1 : 0 }))
  return (
    <Animated.View style={[{ flexDirection: 'row', gap: 8, marginBottom }, visibility]}>
      {children}
    </Animated.View>
  )
}

export default function SwipeableRow({ actions, children, marginBottom }: Props) {
  const swipeableRef = useRef<SwipeableMethods>(null)

  const close = () => swipeableRef.current?.close()

  const renderRightActions = (progress: SharedValue<number>) => (
    <SwipeButtons progress={progress} marginBottom={marginBottom ?? 12}>
      {actions.map((action, index) => (
        <TouchableOpacity
          key={index}
          onPress={() => { action.onPress(); close() }}
          className="justify-center items-center rounded-xl px-5"
          style={{ backgroundColor: action.color }}
        >
          {action.icon
            ? <Ionicons name={action.icon} size={22} color={action.textColor ?? '#0D0F14'} />
            : <Text className="font-semibold text-sm" style={{ color: action.textColor ?? '#0D0F14' }}>{action.label}</Text>
          }
        </TouchableOpacity>
      ))}
    </SwipeButtons>
  )

  return (
<Swipeable
  ref={swipeableRef}
  renderRightActions={renderRightActions}
  overshootRight={false}
  friction={3}
  rightThreshold={40}
  containerStyle={{ overflow: 'visible' }}
  childrenContainerStyle={{ opacity: 1 }}
>
      {children}
    </Swipeable>
  )
}