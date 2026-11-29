// Web replacement for react-native-pager-view (which is native-only).
// Mimics the props used in the app: style, initialPage, onPageSelected({ nativeEvent: { position } }).
import React, { Children, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';

export default function Pager({ style, initialPage = 0, onPageSelected, children }) {
    const [width, setWidth] = useState(0);
    const lastPage = useRef(initialPage);
    const scrollRef = useRef(null);

    const handleLayout = (e) => {
        const w = e.nativeEvent.layout.width;
        setWidth(w);
        if (scrollRef.current && initialPage) {
            scrollRef.current.scrollTo({ x: w * initialPage, animated: false });
        }
    };

    const handleScroll = (e) => {
        if (!width) return;
        const page = Math.round(e.nativeEvent.contentOffset.x / width);
        if (page !== lastPage.current) {
            lastPage.current = page;
            onPageSelected && onPageSelected({ nativeEvent: { position: page } });
        }
    };

    return (
        <View style={style} onLayout={handleLayout}>
            <ScrollView
                ref={scrollRef}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onScroll={handleScroll}
                scrollEventThrottle={16}
                style={{ flex: 1 }}
            >
                {Children.map(children, (child) => (
                    <View style={{ width: width || '100%', height: '100%' }}>{child}</View>
                ))}
            </ScrollView>
        </View>
    );
}
