#!/usr/bin/env node
/**
 * Generate PNG icon from SVG for Spello app
 * Run with: node generate-icon.js
 * 
 * This creates a 512x512 PNG icon that works for macOS Dock
 */

const sharp = require('sharp');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const svgPath = path.join(__dirname, 'src/assets/logo.svg');
const pngPath = path.join(__dirname, 'src/assets/logo.png');
const icnsPath = path.join(__dirname, 'src/assets/logo.icns');

async function generateIcons() {
  console.log('Generating PNG icon from SVG using sharp...');
  
  try {
    // Read SVG and convert to PNG at 512x512
    await sharp(svgPath)
      .resize(512, 512)
      .png()
      .toFile(pngPath);
    
    console.log(`Created: ${pngPath}`);
    
    // Try to create icns for macOS
    if (process.platform === 'darwin') {
      const iconsetPath = path.join(__dirname, 'src/assets/logo.iconset');
      
      try {
        fs.mkdirSync(iconsetPath, { recursive: true });
        
        // Create different sizes for iconset
        const sizes = [16, 32, 64, 128, 256, 512];
        
        for (const size of sizes) {
          const outFile = path.join(iconsetPath, `icon_${size}x${size}.png`);
          const outFile2x = path.join(iconsetPath, `icon_${size}x${size}@2x.png`);
          
          await sharp(svgPath)
            .resize(size, size)
            .png()
            .toFile(outFile);
          
          await sharp(svgPath)
            .resize(size * 2, size * 2)
            .png()
            .toFile(outFile2x);
        }
        
        // Generate icns using macOS iconutil
        execSync(`iconutil -c icns "${iconsetPath}" -o "${icnsPath}"`);
        console.log(`Created: ${icnsPath}`);
        
        // Clean up iconset
        fs.rmSync(iconsetPath, { recursive: true });
      } catch (e) {
        console.log('Could not create .icns file:', e.message);
      }
    }
    
    console.log('Done! Restart the app to see the new icon.');
  } catch (e) {
    console.error('Error converting:', e.message);
    process.exit(1);
  }
}

generateIcons();

