import { DetectionResult, DiseaseType } from '../types';

export class SkinAnalysisService {
  /**
   * Captures a JPEG base64 frame from an HTML video or image element
   */
  public captureFrame(mediaElement: HTMLVideoElement | HTMLImageElement): string | null {
    try {
      const canvas = document.createElement('canvas');
      let width = 640;
      let height = 480;

      if (mediaElement instanceof HTMLVideoElement) {
        if (!mediaElement.videoWidth || !mediaElement.videoHeight) return null;
        width = mediaElement.videoWidth;
        height = mediaElement.videoHeight;
      } else if (mediaElement instanceof HTMLImageElement) {
        if (!mediaElement.naturalWidth || !mediaElement.naturalHeight) return null;
        width = mediaElement.naturalWidth;
        height = mediaElement.naturalHeight;
      }

      // Limit resolution to optimize speed (max 800px)
      const maxDim = 800;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      ctx.drawImage(mediaElement, 0, 0, width, height);
      return canvas.toDataURL('image/jpeg', 0.82);
    } catch (err) {
      console.warn('Frame capture error:', err);
      return null;
    }
  }

  public async analyzeSkin(imageBase64: string, signal?: AbortSignal): Promise<DetectionResult> {
    const response = await fetch('/api/analyze-skin', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({imageBase64}),signal});
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Analysis failed');
    return data as DetectionResult;
  }
}
export const skinAnalysisService = new SkinAnalysisService();
