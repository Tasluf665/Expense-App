import { Redirect } from 'expo-router';

// Placeholder route for the centre "+" tab. The tab opens a quick-add menu instead of
// navigating here; if someone lands on it anyway (e.g. a deep link), send them home.
export default function AddScreen() {
    return <Redirect href="/HomeScreen" />;
}
