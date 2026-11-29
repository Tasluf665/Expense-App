import { createSlice } from "@reduxjs/toolkit";
import { buildColors, DEFAULT_PALETTE, PALETTES } from "../constant/Palettes";

const initialState = {
    mode: 'light',            // 'light' | 'dark'
    palette: DEFAULT_PALETTE, // 'ocean' | 'emerald' | 'indigo' | 'sunset'
};

// Kept for backwards compatibility: returns the colours for a mode (and palette).
export const getColors = (mode, palette = DEFAULT_PALETTE) => buildColors(palette, mode);

const themeSlice = createSlice({
    name: "theme",
    initialState,
    reducers: {
        toggleTheme: (state) => {
            state.mode = state.mode === 'light' ? 'dark' : 'light';
        },
        setTheme: (state, action) => {
            state.mode = action.payload;
        },
        setPalette: (state, action) => {
            if (PALETTES[action.payload]) state.palette = action.payload;
        },
    },
});

export const { toggleTheme, setTheme, setPalette } = themeSlice.actions;
export default themeSlice.reducer;
