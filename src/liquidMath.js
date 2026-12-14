// Toán học thuần cho hiệu ứng "Nước chảy" (mô hình bể thông nhau):
// Một vòng kín N ô (bể) được coi như một ống tròn. Thể tích mỗi ô = diện tích ô.
// Khối nước (blob) của ô i bị ép trôi theo vòng đến ô (i + s), co giãn theo thể tích
// từng ô nó đi qua (bể rộng -> mép nước đi chậm, bể hẹp -> mép nước đi nhanh).

/** Chia vòng thành toạ độ thể tích tích luỹ. */
export function ringLayout(vols) {
  const X = [];
  let acc = 0;
  for (const v of vols) {
    X.push(acc);
    acc += v;
  }
  return { X, T: acc };
}

/** Vị trí đích (đã "mở vòng") của đầu mỗi khối nước sau khi dịch s ô theo vòng. */
export function ringTargets(X, T, s) {
  const N = X.length;
  return X.map((_, i) => {
    const j = (((i + s) % N) + N) % N;
    return X[j] + Math.floor((i + s) / N) * T;
  });
}

/**
 * Tại thời điểm e (0..1, đã làm mượt) cho biết mỗi ô chứa những khối nước nào
 * (theo thứ tự dọc chiều dòng chảy), kèm vị trí mép nước f trong ô (0..1).
 */
export function ringFrame(X, vols, T, Xt, e) {
  const N = X.length;
  const ord = [];
  for (let i = 0; i < N; i++) {
    const b = X[i] + e * (Xt[i] - X[i]);
    ord.push({ bm: ((b % T) + T) % T, i });
  }
  ord.sort((a, b) => a.bm - b.bm);

  const blobAt = (x) => {
    let r = ord[N - 1].i;
    for (let q = 0; q < N; q++) {
      if (ord[q].bm <= x + 1e-9) r = ord[q].i;
      else break;
    }
    return r;
  };

  const cells = [];
  for (let k = 0; k < N; k++) {
    const x0 = X[k];
    const v = vols[k];
    const x1 = x0 + v;
    const eps = v * 1e-4;
    const segs = [{ f: 0, blob: blobAt(x0 + eps) }];
    for (let q = 0; q < N; q++) {
      const o = ord[q];
      if (o.bm > x0 + eps && o.bm < x1 - eps) {
        segs.push({ f: (o.bm - x0) / v, blob: o.i });
      }
    }
    cells.push(segs);
  }
  return { cells, blobAt };
}
