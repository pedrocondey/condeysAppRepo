// Re-exports the WorkoutDetailScreen so that when navigating to a workout plan
// from within the clients tab, the navigation stays within the clients stack
// (no cross-tab redirect). The [planId] param is used as the workout plan ID.
export { default } from "@/app/(pt)/workouts/[id]";
