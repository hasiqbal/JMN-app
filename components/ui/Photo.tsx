import React from 'react';
import { ImageBackground, StyleSheet, type ImageBackgroundProps } from 'react-native';

/** A picture behind other content. It always covers its whole box, on phones and on the web. */
export function Photo({ imageStyle, ...rest }: ImageBackgroundProps) {
  return <ImageBackground resizeMode="cover" {...rest} imageStyle={[styles.cover, imageStyle]} />;
}

const styles = StyleSheet.create({ cover: { width: '100%', height: '100%' } });
