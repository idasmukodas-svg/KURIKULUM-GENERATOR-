// =========================================================================
// BUKU INDUK SISWA TERPISAH PER KELAS
// =========================================================================
const BUKU_INDUK_SISWA_KEY = 'trihira_buku_induk_siswa_v1';

function normalizeBukuIndukClassKey(kelas) {
  return String(kelas || state?.selectedKelas || 'Kelas IX-A').trim();
}

function readBukuIndukStudentsMap() {
  try {
    const raw = JSON.parse(localStorage.getItem(BUKU_INDUK_SISWA_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return {};

    const sourceMap =
      raw.classes && typeof raw.classes === 'object' ? raw.classes : raw;

    const cleanMap = {};
    Object.keys(sourceMap).forEach((classKey) => {
      if (classKey === 'updatedAt' || classKey === 'source') return;
      const list = sourceMap[classKey];
      if (Array.isArray(list)) {
        cleanMap[String(classKey).trim()] = list
          .map((item, idx) => {
            if (typeof item === 'string') {
              const nama = item.trim();
              if (!nama) return null;
              return { id: `st-${classKey}-${idx}`, nis: '-', nisn: '', nama };
            }
            if (!item || typeof item !== 'object') return null;
            const nama = String(item.nama || '').trim();
            if (!nama) return null;
            const nisn = String(item.nisn || '').trim();
            const nis = String(item.nis || nisn || '-').trim() || '-';
            return {
              id: String(item.id || `st-${classKey}-${idx}`),
              nis,
              nisn,
              nama
            };
          })
          .filter(Boolean);
      }
    });

    return cleanMap;
  } catch (err) {
    console.warn('Gagal membaca data Buku Induk siswa:', err);
    return {};
  }
}

function writeBukuIndukStudentsMap(classesMap) {
  try {
    const normalized = {};
    Object.keys(classesMap || {}).forEach((classKey) => {
      const k = String(classKey || '').trim();
      if (!k) return;
      const arr = Array.isArray(classesMap[k]) ? classesMap[k] : [];
      normalized[k] = arr;
    });

    localStorage.setItem(
      BUKU_INDUK_SISWA_KEY,
      JSON.stringify({
        source: 'buku-induk-adm-guru',
        updatedAt: new Date().toISOString(),
        classes: normalized
      })
    );
    return true;
  } catch (err) {
    console.warn('Gagal menyimpan data Buku Induk siswa:', err);
    return false;
  }
}

function getBukuIndukStudentsByClass(kelas) {
  const key = normalizeBukuIndukClassKey(kelas);
  const map = readBukuIndukStudentsMap();

  if (Array.isArray(map[key]) && map[key].length > 0) {
    return map[key];
  }

  const legacyList = state?.studentsByClass?.[key];
  if (Array.isArray(legacyList) && legacyList.length > 0) {
    saveBukuIndukStudentsByClass(key, legacyList);
    return readBukuIndukStudentsMap()[key] || [];
  }

  return Array.isArray(map[key]) ? map[key] : [];
}

function saveBukuIndukStudentsByClass(kelas, studentsList) {
  const key = normalizeBukuIndukClassKey(kelas);
  const map = readBukuIndukStudentsMap();

  map[key] = (Array.isArray(studentsList) ? studentsList : [])
    .map((item, idx) => {
      if (typeof item === 'string') {
        const nama = item.trim();
        if (!nama) return null;
        return { id: `st-${Date.now()}-${idx}`, nis: '-', nisn: '', nama };
      }
      if (!item || typeof item !== 'object') return null;
      const nama = String(item.nama || '').trim();
      if (!nama) return null;
      const nisn = String(item.nisn || '').trim();
      const nis = String(item.nis || nisn || '-').trim() || '-';
      return {
        id: String(item.id || `st-${Date.now()}-${idx}`),
        nis,
        nisn,
        nama
      };
    })
    .filter(Boolean);

  writeBukuIndukStudentsMap(map);

  if (state && typeof state === 'object') {
    if (!state.studentsByClass || typeof state.studentsByClass !== 'object') {
      state.studentsByClass = {};
    }
    state.studentsByClass[key] = map[key];
  }

  return map[key];
}

function upsertBukuIndukStudent(kelas, studentData) {
  const key = normalizeBukuIndukClassKey(kelas);
  const current = getBukuIndukStudentsByClass(key);
  const nama = String(studentData?.nama || '').trim();
  if (!nama) return current;

  const nisn = String(studentData?.nisn || '').trim();
  const nis = String(studentData?.nis || nisn || '-').trim() || '-';
  const id = String(studentData?.id || `st-${Date.now()}`);

  const idx = current.findIndex((s) => String(s.id) === id);
  const nextStudent = { id, nis, nisn, nama };

  if (idx >= 0) {
    current[idx] = { ...current[idx], ...nextStudent };
  } else {
    current.push(nextStudent);
  }

  return saveBukuIndukStudentsByClass(key, current);
}

function removeBukuIndukStudent(kelas, studentId) {
  const key = normalizeBukuIndukClassKey(kelas);
  const current = getBukuIndukStudentsByClass(key);
  const filtered = current.filter((s) => String(s.id) !== String(studentId));
  return saveBukuIndukStudentsByClass(key, filtered);
}

// =========================================================================
// EKSPOR & IMPOR JSON BUKU INDUK SISWA
// =========================================================================
function getBukuIndukTemplateData() {
  return {
    source: 'buku-induk-adm-guru',
    version: 1,
    exportedAt: new Date().toISOString(),
    classes: {
      'Kelas IX-A': [
        { id: 'st-sample-1', nis: '1001', nisn: '0123456789', nama: 'Contoh Nama Siswa 1' },
        { id: 'st-sample-2', nis: '1002', nisn: '0123456790', nama: 'Contoh Nama Siswa 2' }
      ]
    }
  };
}

function downloadBukuIndukJsonTemplate() {
  const tpl = getBukuIndukTemplateData();
  const blob = new Blob([JSON.stringify(tpl, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'template_buku_induk_siswa.json';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  if (typeof showToast === 'function') {
    showToast('Template JSON Buku Induk berhasil diunduh.');
  }
}

function exportBukuIndukJson() {
  const classesMap = readBukuIndukStudentsMap();
  const payload = {
    source: 'buku-induk-adm-guru',
    version: 1,
    exportedAt: new Date().toISOString(),
    classes: classesMap
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateTag = new Date().toISOString().split('T')[0];
  link.href = url;
  link.download = `buku_induk_siswa_${dateTag}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  if (typeof showToast === 'function') {
    showToast('Data JSON Buku Induk berhasil diekspor.');
  }
}

function importBukuIndukJsonFile(file, mergeMode = true) {
  if (!file) return;
  const reader = new FileReader();

  reader.onload = (event) => {
    try {
      const parsed = JSON.parse(String(event.target?.result || '{}'));
      const incomingRaw =
        parsed && typeof parsed === 'object'
          ? (parsed.classes && typeof parsed.classes === 'object' ? parsed.classes : parsed)
          : null;

      if (!incomingRaw || typeof incomingRaw !== 'object') {
        if (typeof showToast === 'function') {
          showToast('Format JSON Buku Induk tidak valid.', 'warning');
        }
        return;
      }

      const currentMap = mergeMode ? readBukuIndukStudentsMap() : {};
      let importedClasses = 0;
      let importedStudents = 0;

      Object.keys(incomingRaw).forEach((classKey) => {
        if (['source', 'version', 'exportedAt', 'updatedAt'].includes(classKey)) return;
        const rawList = incomingRaw[classKey];
        if (!Array.isArray(rawList)) return;

        const cleanClass = String(classKey).trim();
        if (!cleanClass) return;

        const existingList = Array.isArray(currentMap[cleanClass]) ? [...currentMap[cleanClass]] : [];
        const existingIds = new Set(existingList.map((s) => String(s.id)));

        rawList.forEach((item, idx) => {
          const nama = typeof item === 'string' ? item.trim() : String(item?.nama || '').trim();
          if (!nama) return;
          const nisn = typeof item === 'object' ? String(item?.nisn || '').trim() : '';
          const nis =
            typeof item === 'object'
              ? String(item?.nis || nisn || '-').trim() || '-'
              : '-';
          const id =
            typeof item === 'object' && item?.id
              ? String(item.id).trim()
              : `st-${cleanClass}-${Date.now()}-${idx}`;

          if (mergeMode && existingIds.has(id)) {
            const targetIdx = existingList.findIndex((s) => String(s.id) === id);
            if (targetIdx >= 0) {
              existingList[targetIdx] = { ...existingList[targetIdx], nis, nisn, nama };
            }
          } else {
            existingList.push({ id, nis, nisn, nama });
            existingIds.add(id);
          }
          importedStudents++;
        });

        currentMap[cleanClass] = existingList;
        importedClasses++;
      });

      writeBukuIndukStudentsMap(currentMap);
      if (state && typeof state === 'object') {
        state.studentsByClass = currentMap;
      }

      if (typeof markDirtyAndSave === 'function') markDirtyAndSave();
      if (typeof renderAll === 'function') renderAll();
      if (typeof renderModalStudentList === 'function') renderModalStudentList();
      if (typeof renderStudentManagerList === 'function') renderStudentManagerList();

      if (typeof showToast === 'function') {
        showToast(
          `Impor selesai: ${importedStudents} siswa di ${importedClasses} kelas.`,
          'success'
        );
      }
    } catch (err) {
      console.warn('Gagal mengimpor JSON Buku Induk:', err);
      if (typeof showToast === 'function') {
        showToast('File JSON rusak atau tidak bisa dibaca.', 'error');
      }
    }
  };

  reader.readAsText(file);
}

Object.assign(window, {
  BUKU_INDUK_SISWA_KEY,
  readBukuIndukStudentsMap,
  writeBukuIndukStudentsMap,
  getBukuIndukStudentsByClass,
  saveBukuIndukStudentsByClass,
  upsertBukuIndukStudent,
  removeBukuIndukStudent,
  getBukuIndukTemplateData,
  downloadBukuIndukJsonTemplate,
  exportBukuIndukJson,
  importBukuIndukJsonFile
});
