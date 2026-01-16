import fs from 'fs/promises';
import path from 'path';
import axios from 'axios';
import AdmZip from 'adm-zip';
import { AppConfig } from './types';

export class ArchiveHandler {
  constructor(private config: AppConfig) {}

  async downloadAndExtract(): Promise<void> {
    if (!this.config.allureArchiveUrl) {
      return;
    }

    console.log('📦 Downloading archive from URL...');

    try {
      // Create temp directory
      await fs.mkdir(this.config.tempDir, { recursive: true });

      const archivePath = path.join(this.config.tempDir, 'allure-archive.zip');

      // Check if URL is local file or remote
      if (
        this.config.allureArchiveUrl.startsWith('http://') ||
        this.config.allureArchiveUrl.startsWith('https://')
      ) {
        // Download from URL
        const response = await axios.get(this.config.allureArchiveUrl, {
          responseType: 'arraybuffer'
        });

        await fs.writeFile(archivePath, response.data);
        console.log('✅ Archive downloaded');
      } else {
        // It's a local path
        const sourceBuffer = await fs.readFile(this.config.allureArchiveUrl);
        await fs.writeFile(archivePath, sourceBuffer);
        console.log('✅ Archive copied from local path');
      }

      // Extract archive
      console.log('📂 Extracting archive...');
      const zip = new AdmZip(archivePath);
      zip.extractAllTo(this.config.allureResultsPath, true);

      console.log(`✅ Archive extracted to ${this.config.allureResultsPath}`);

      // Clean up
      await fs.unlink(archivePath);
    } catch (err) {
      const error = err as Error;
      console.error('Archive download/extract error:', error.message);
      throw err;
    }
  }
}
