export interface CompressedPhoto {
  data_url: string;
  orig_kb: number;
  comp_kb: number;
  saved_pct: number;
  width: number;
  height: number;
}

function estimateKb(dataUrl: string): number {
  const base64 = dataUrl.split(',')[1] ?? '';
  return Math.max(1, Math.round((base64.length * 0.75) / 1024));
}

/**
 * 업로드 전 기기에서 긴 변 1080px(무료) / 1920px(PRO) WebP로 압축한다.
 * 서버 이미지 변환 비용 없이 장당 4MB → 150KB 수준으로 줄인다.
 */
export function compressImageFile(file: File, maxEdge: number, quality = 0.75): Promise<CompressedPhoto> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('사진을 읽지 못했어요.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('사진 형식을 확인해 주세요.'));
      img.onload = () => {
        try {
          let { width, height } = img;
          if (Math.max(width, height) > maxEdge) {
            const ratio = maxEdge / Math.max(width, height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('이 브라우저에서는 사진 압축을 지원하지 않아요.');
          ctx.drawImage(img, 0, 0, width, height);
          let dataUrl = canvas.toDataURL('image/webp', quality);
          if (!dataUrl.startsWith('data:image/webp')) dataUrl = canvas.toDataURL('image/jpeg', quality);
          const origKb = Math.max(1, Math.round(file.size / 1024));
          const compKb = estimateKb(dataUrl);
          resolve({
            data_url: dataUrl,
            orig_kb: origKb,
            comp_kb: compKb,
            saved_pct: Math.max(0, Math.round((1 - compKb / origKb) * 100)),
            width,
            height,
          });
        } catch (error) {
          reject(error instanceof Error ? error : new Error('사진 압축에 실패했어요.'));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/** 사진이 없어도 포토북을 체험할 수 있는 샘플 추억 카드 */
export function makeSamplePhoto(title: string, subtitle: string, c1 = '#3186FF', c2 = '#10B981'): string {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 420;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    const grad = ctx.createLinearGradient(0, 0, 640, 420);
    grad.addColorStop(0, c1);
    grad.addColorStop(1, c2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 640, 420);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.arc(520, 90, 110, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(110, 360, 130, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(title.slice(0, 18), 44, 210);
    ctx.font = '500 20px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillText(subtitle.slice(0, 28), 44, 252);
    ctx.font = '600 15px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText('MoaPlan Photobook · WebP Compressed', 44, 376);
    return canvas.toDataURL('image/webp', 0.78);
  } catch {
    return '';
  }
}
