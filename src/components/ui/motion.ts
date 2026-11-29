import {
  cubicBezier,
  Easing,
  FadeIn,
  FadeInLeft,
  FadeInRight,
  FadeOut,
  FadeOutDown,
  FadeInDown,
  ZoomIn,
  LinearTransition,
  ReduceMotion,
} from 'react-native-reanimated';

/**
 * Shared motion tokens (expo-animation skill). Strong ease-out for things entering, ease-in-out
 * for things moving on screen, nothing over 300ms, and every builder follows the system
 * "reduce motion" setting. Builders live at module scope so they are not rebuilt per render.
 */
export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
export const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);
/** For Reanimated CSS transitions (`transitionTimingFunction`). */
export const CSS_EASE_OUT = cubicBezier(0.23, 1, 0.32, 1);

export const motion = {
  /** A view or value swapping in place (switching List and Calendar, a new filter value). */
  fadeIn: FadeIn.duration(180).easing(EASE_OUT).reduceMotion(ReduceMotion.System),
  fadeOut: FadeOut.duration(120).easing(EASE_OUT).reduceMotion(ReduceMotion.System),
  /** The next month arrives from the side the person navigated towards. */
  fromRight: FadeInRight.duration(220).easing(EASE_OUT).reduceMotion(ReduceMotion.System),
  fromLeft: FadeInLeft.duration(220).easing(EASE_OUT).reduceMotion(ReduceMotion.System),
  /** Rows that stay on screen slide into their new place when the list above them changes. */
  /** Toasts rise in from the bottom and sink away. */
  toastIn: FadeInDown.duration(260).easing(EASE_OUT).reduceMotion(ReduceMotion.System),
  toastOut: FadeOutDown.duration(180).easing(EASE_OUT).reduceMotion(ReduceMotion.System),
  /** A small icon popping in after an action succeeds (the Remind check mark). */
  pop: ZoomIn.duration(220).easing(EASE_OUT).reduceMotion(ReduceMotion.System),
  reflow: LinearTransition.duration(220).easing(EASE_IN_OUT).reduceMotion(ReduceMotion.System),
};
