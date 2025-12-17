// public/main.js

// 統一的 fetch 包裝：支援 JSON + FormData
async function apiFetch(url, options = {}) {
  const isFormData = options.body instanceof FormData;

  // FormData 時不要自己塞 Content-Type，瀏覽器會自動幫你帶 boundary
  const headers = isFormData
    ? (options.headers || {})
    : {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      };

  const res = await fetch(url, {
    ...options,
    headers,
  });

  // 先把原始文字整個讀出來，再試著 parse 成 JSON
  const rawText = await res.text();
  let data;
  try {
    data = JSON.parse(rawText);
  } catch (e) {
    data = {
      error: "非 JSON 回應或 JSON 解析失敗",
      raw: rawText,
    };
  }

  // Debug 區：把最後一次 API 回傳丟到 #last-response
  const last = document.getElementById("last-response");
  if (last) {
    last.textContent = JSON.stringify(
      {
        ok: res.ok,
        status: res.status,
        body: data,
      },
      null,
      2
    );
  }

  if (!res.ok) {
    const msg =
      data && typeof data === "object" && data.error
        ? data.error
        : `HTTP ${res.status}`;
    throw new Error(msg);
  }

  return data;
}

// 統一更新 <pre> 的小工具
function setPre(id, obj) {
  const pre = document.getElementById(id);
  if (!pre) return;
  pre.textContent =
    typeof obj === "string" ? obj : JSON.stringify(obj, null, 2);
}

// ─────────────────────────────
// 工地 / 工項列表載入
// ─────────────────────────────

async function refreshSites() {
  try {
    const resp = await apiFetch("/api/sites");
    const list = resp.data || resp;
    setPre("sites-list", list);

    const sel = document.getElementById("workitem-site-select");
    if (sel) {
      sel.innerHTML = "";
      const emptyOpt = document.createElement("option");
      emptyOpt.value = "";
      emptyOpt.textContent = "請選擇工地";
      sel.appendChild(emptyOpt);

      (list || []).forEach((s) => {
        const opt = document.createElement("option");
        opt.value = s.id;
        opt.textContent = `${s.id} - s${s.name}`;
        sel.appendChild(opt);
      });
    }
  } catch (err) {
    console.error(err);
  }
}

async function refreshWorkItems() {
  try {
    const resp = await apiFetch("/api/work-items");
    setPre("workitems-list", resp.data || resp);
  } catch (err) {
    console.error(err);
  }
}

// ─────────────────────────────
// 檢查表模板編輯用小工具（/api/checklists/:id 那一塊）
// ─────────────────────────────

let currentChecklistEditingId = null;

// 將 items 渲染成可編輯表單
function renderChecklistEditItems(items) {
  const container = document.getElementById("edit-checklist-items");
  if (!container) return;
  container.innerHTML = "";

  if (!Array.isArray(items) || !items.length) {
    container.textContent = "（目前沒有任何檢查項目）";
    return;
  }

  items.forEach((item) => {
    const div = document.createElement("div");
    div.className = "ck-item";
    div.dataset.id = item.id || "";

    div.style.border = "1px solid #e2e8f0";
    div.style.borderRadius = "4px";
    div.style.padding = "6px";
    div.style.marginBottom = "6px";

    const labelVal = (item.label || "").replace(/"/g, "&quot;");
    const standardVal = (item.standard || "").replace(/"/g, "&quot;");

    div.innerHTML = `
      <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:flex-end;">
        <div style="flex: 2 1 200px;">
          <label>標籤（label）
            <input type="text" class="ck-label" value="${labelVal}" style="width:100%; box-sizing:border-box;">
          </label>
        </div>
        <div style="flex: 2 1 200px;">
          <label>檢查標準（standard）
            <input type="text" class="ck-standard" value="${standardVal}" style="width:100%; box-sizing:border-box;">
          </label>
        </div>
        <div style="flex: 1 1 120px;">
          <label>輸入型別
            <select class="ck-input-type" style="width:100%;">
              <option value="text" ${item.input_type === "text" ? "selected" : ""}>text</option>
              <option value="select" ${item.input_type === "select" ? "selected" : ""}>select</option>
              <option value="number" ${item.input_type === "number" ? "selected" : ""}>number</option>
              <option value="checkbox" ${item.input_type === "checkbox" ? "selected" : ""}>checkbox</option>
            </select>
          </label>
        </div>
        <div style="flex: 1 1 160px;">
          <label>選項（逗號分隔）
            <input type="text" class="ck-options"
              value="${
                item.options
                  ? (() => {
                      try {
                        const parsed = JSON.parse(item.options);
                        return Array.isArray(parsed)
                          ? parsed.join(",")
                          : String(item.options);
                      } catch {
                        return String(item.options);
                      }
                    })()
                  : ""
              }"
              style="width:100%; box-sizing:border-box;">
          </label>
        </div>
        <div style="flex: 0 0 80px;">
          <label>必填
            <input type="checkbox" class="ck-required" ${item.required ? "checked" : ""}>
          </label>
        </div>
        <div style="flex: 0 0 100px;">
          <label>phase
            <select class="ck-phase" style="width:100%;">
              <option value="none" ${item.phase === "none" ? "selected" : ""}>none</option>
              <option value="pre" ${item.phase === "pre" ? "selected" : ""}>pre</option>
              <option value="mid" ${item.phase === "mid" ? "selected" : ""}>mid</option>
              <option value="post" ${item.phase === "post" ? "selected" : ""}>post</option>
            </select>
          </label>
        </div>
        <div style="flex: 0 0 80px;">
          <label>順序
            <input type="number" class="ck-order" value="${item.order_index ?? 0}" style="width:100%; box-sizing:border-box;">
          </label>
        </div>
        <div style="flex: 0 0 60px; text-align:right;">
          <button type="button" class="ck-delete-btn" style="margin-top:4px;">刪除</button>
        </div>
      </div>
    `;

    container.appendChild(div);
  });
}

// 載入指定 checklist_id 的資料
async function loadChecklistForEdit(id) {
  const sec = document.getElementById("edit-checklist-section");
  if (!sec) return;
  try {
    const resp = await apiFetch(`/api/checklists/${id}`);
    const data = resp.data || resp;

    // debug
    const debug = document.getElementById("checklist-debug");
    if (debug) {
      debug.textContent = JSON.stringify(data, null, 2);
    }

    currentChecklistEditingId = data.checklist.id;

    const nameInput = document.getElementById("edit-checklist-name");
    const descInput = document.getElementById("edit-checklist-desc");
    if (nameInput) nameInput.value = data.checklist.name || "";
    if (descInput) descInput.value = data.checklist.description || "";

    renderChecklistEditItems(data.items || []);
    sec.style.display = "block";
  } catch (err) {
    alert(err.message);
  }
}

// 儲存目前畫面上的 checklist 變更
async function saveChecklistEdits() {
  if (!currentChecklistEditingId) {
    alert("請先載入檢查表");
    return;
  }

  const id = currentChecklistEditingId;
  const nameInput = document.getElementById("edit-checklist-name");
  const descInput = document.getElementById("edit-checklist-desc");
  const container = document.getElementById("edit-checklist-items");

  const name = nameInput ? nameInput.value.trim() : "";
  const description = descInput ? descInput.value.trim() : "";

  // 1) 先更新檢查表基本資訊
  await apiFetch(`/api/checklists/${id}`, {
    method: "PUT",
    body: JSON.stringify({ name, description }),
  });

  // 2) 再更新 items
  const blocks = container
    ? Array.from(container.querySelectorAll(".ck-item"))
    : [];
  const itemsPayload = blocks.map((div) => {
    const itemId = Number(div.dataset.id);
    const label = div.querySelector(".ck-label")?.value || "";
    const standard = div.querySelector(".ck-standard")?.value || "";
    const inputType = div.querySelector(".ck-input-type")?.value || "text";
    const optionsRaw = div.querySelector(".ck-options")?.value || "";
    const required = !!div.querySelector(".ck-required")?.checked;
    const phase = div.querySelector(".ck-phase")?.value || "none";
    const orderIndex = Number(div.querySelector(".ck-order")?.value || "0");

    const options =
      optionsRaw.trim() === ""
        ? []
        : optionsRaw
            .split(",")
            .map((s) => s.trim())
            .filter((s) => s);

    return {
      id: itemId,
      label,
      standard,
      input_type: inputType,
      options,
      required,
      order_index: orderIndex,
      phase,
    };
  });

  const resp = await apiFetch(`/api/checklists/${id}/items`, {
    method: "PUT",
    body: JSON.stringify({ items: itemsPayload }),
  });

  alert("檢查表已更新完成！");
  renderChecklistEditItems((resp.data && resp.data.items) || []);
}

// ─────────────────────────────
// M12：工地總覽 Dashboard（樹狀顯示 / 深度刪除）
// ─────────────────────────────

async function loadSiteDashboard() {
  const debugPre = document.getElementById("site-dashboard-debug");
  const treeDiv = document.getElementById("site-dashboard-tree");
  if (debugPre) debugPre.textContent = "";
  if (treeDiv) treeDiv.innerHTML = "";

  const resp = await apiFetch("/api/dashboard/sites");
  const data = resp.data || resp || [];

  if (debugPre) {
    debugPre.textContent = JSON.stringify(data, null, 2);
  }
  if (!treeDiv) return;

  renderSiteDashboard(data);
}

function renderSiteDashboard(sites) {
  const treeDiv = document.getElementById("site-dashboard-tree");
  if (!treeDiv) return;
  treeDiv.innerHTML = "";

  if (!Array.isArray(sites) || !sites.length) {
    treeDiv.innerHTML =
      '<div style="color:#9ca3af; font-size:13px;">目前尚無任何工地 / 檢查資料。</div>';
    return;
  }

  sites.forEach((site) => {
    const siteBox = document.createElement("div");
    siteBox.className = "dash-site";
    siteBox.style.border = "1px solid #e5e7eb";
    siteBox.style.borderRadius = "10px";
    siteBox.style.padding = "8px 10px";
    siteBox.style.marginBottom = "10px";
    siteBox.style.background = "#ffffff";

    const siteHeader = document.createElement("div");
    siteHeader.style.display = "flex";
    siteHeader.style.justifyContent = "space-between";
    siteHeader.style.alignItems = "center";
    siteHeader.style.marginBottom = "6px";

    siteHeader.innerHTML = `
      <div>
        <strong>工地 #${site.site_id}：${site.site_name || ""}</strong>
        <div style="font-size:12px; color:#64748b;">
          位置：${site.location || "（未填）"}　
          工項：${site.total_work_items || 0}　
          RUN：${site.total_runs || 0}　
          PDF：${site.total_files || 0}　
          圖片：${site.total_images || 0}
        </div>
      </div>
      <button
        type="button"
        class="dash-delete-site"
        data-site-id="${site.site_id}"
        data-site-name="${site.site_name || ""}"
        data-runs="${site.total_runs || 0}"
        data-files="${site.total_files || 0}"
        data-images="${site.total_images || 0}"
        style="color:#b91c1c; font-size:12px;"
      >刪除整個工地</button>
    `;

    siteBox.appendChild(siteHeader);

    const wiContainer = document.createElement("div");
    wiContainer.style.marginLeft = "8px";

    if (!site.work_items || !site.work_items.length) {
      wiContainer.innerHTML =
        '<div style="font-size:12px; color:#9ca3af;">（尚無工項）</div>';
    } else {
      site.work_items.forEach((wi) => {
        const wiBox = document.createElement("div");
        wiBox.style.borderLeft = "2px solid #e5e7eb";
        wiBox.style.paddingLeft = "8px";
        wiBox.style.marginBottom = "6px";

        wiBox.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <div style="font-size:13px;">
              ▶ 工項 #${wi.work_item_id}：${wi.name || ""}
              <span style="color:#94a3b8;">（${wi.trade || "未填"}）</span>
              <span style="color:#64748b; font-size:12px; margin-left:4px;">
                RUN：${wi.run_count || 0}，PDF：${wi.file_count || 0}，圖片：${wi.image_count || 0}
              </span>
            </div>
            <button
              type="button"
              class="dash-delete-work-item"
              data-work-item-id="${wi.work_item_id}"
              data-work-item-name="${wi.name || ""}"
              data-runs="${wi.run_count || 0}"
              data-files="${wi.file_count || 0}"
              data-images="${wi.image_count || 0}"
              style="color:#b91c1c; font-size:11px;"
            >刪除此工項</button>
          </div>
        `;

        const runList = document.createElement("div");
        runList.style.marginLeft = "10px";
        runList.style.marginTop = "4px";

        if (!wi.runs || !wi.runs.length) {
          runList.innerHTML =
            '<div style="font-size:12px; color:#9ca3af;">（尚無檢查 RUN）</div>';
        } else {
          wi.runs.forEach((r) => {
            const runBox = document.createElement("div");
            runBox.style.borderLeft = "2px dashed #e5e7eb";
            runBox.style.paddingLeft = "8px";
            runBox.style.marginBottom = "4px";

            const filesInfo =
              r.file_count > 0
                ? `${r.file_count} 個 PDF/檔案`
                : "無 PDF";
            const imgsInfo =
              r.image_count > 0 ? `${r.image_count} 張圖片` : "無圖片";

            runBox.innerHTML = `
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <div style="font-size:12px;">
                  ▷ RUN #${r.run_id}　狀態：${r.status || ""}　
                  日期：${r.run_date || ""}<br>
                  檢查表：${r.checklist_name || "(未設定)"}　
                  <span style="color:#64748b;">${filesInfo}，${imgsInfo}</span>
                </div>
                <div style="display:flex; gap:4px;">
                  <button
                    type="button"
                    class="dash-open-report-pdf"
                    data-run-id="${r.run_id}"
                    style="font-size:11px;"
                  >PDF 報告</button>
                  <button
                    type="button"
                    class="dash-open-report-docx"
                    data-run-id="${r.run_id}"
                    style="font-size:11px;"
                  >Word 報告</button>
                  <button
                    type="button"
                    class="dash-delete-run"
                    data-run-id="${r.run_id}"
                    data-files="${r.file_count || 0}"
                    data-images="${r.image_count || 0}"
                    style="color:#b91c1c; font-size:11px;"
                  >刪除此 RUN</button>
                </div>
              </div>
            `;

            runList.appendChild(runBox);
          });
        }

        wiBox.appendChild(runList);
        wiContainer.appendChild(wiBox);
      });
    }

    if (site.orphan_files && site.orphan_files.length) {
      const orphanDiv = document.createElement("div");
      orphanDiv.style.marginTop = "6px";
      orphanDiv.style.fontSize = "12px";
      orphanDiv.style.color = "#f97316";
      orphanDiv.textContent = `※ 此工地尚有 ${
        site.orphan_files.length
      } 個未綁定 RUN 的 PDF / 檔案（多半是模板來源）。`;
      wiContainer.appendChild(orphanDiv);
    }

    siteBox.appendChild(wiContainer);
    treeDiv.appendChild(siteBox);
  });

  if (!treeDiv.dataset.bound) {
    treeDiv.addEventListener("click", async (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;

      if (btn.classList.contains("dash-open-report-pdf")) {
        const runId = btn.dataset.runId;
        if (runId) {
          window.open(`/api/reports/checklist-run/${runId}/pdf`, "_blank");
        }
        return;
      }
      if (btn.classList.contains("dash-open-report-docx")) {
        const runId = btn.dataset.runId;
        if (runId) {
          window.open(`/api/reports/checklist-run/${runId}/docx`, "_blank");
        }
        return;
      }

      if (btn.classList.contains("dash-delete-run")) {
        const runId = Number(btn.dataset.runId);
        const files = Number(btn.dataset.files || "0");
        const images = Number(btn.dataset.images || "0");
        if (
          !confirm(
            `⚠ 確定要刪除 RUN #${runId} 嗎？\n\n` +
              `將一併刪除：\n` +
              `- ${files} 個相關檔案（PDF/檔案）\n` +
              `- ${images} 張相關圖片\n` +
              `- 該 RUN 的 AI 判定與檢查紀錄。\n\n此操作無法恢復！`
          )
        ) {
          return;
        }
        try {
          await apiFetch(`/api/dashboard/run/${runId}`, {
            method: "DELETE",
          });
          await loadSiteDashboard();
        } catch (err) {
          alert("刪除 RUN 失敗：" + err.message);
        }
        return;
      }

      if (btn.classList.contains("dash-delete-work-item")) {
        const wiId = Number(btn.dataset.workItemId);
        const name = btn.dataset.workItemName || "";
        const runs = Number(btn.dataset.runs || "0");
        const files = Number(btn.dataset.files || "0");
        const images = Number(btn.dataset.images || "0");

        if (
          !confirm(
            `⚠ 確定要刪除工項「${name}」（ID=${wiId}）嗎？\n\n` +
              `將一併刪除：\n` +
              `- ${runs} 個 RUN\n` +
              `- ${files} 個相關檔案（PDF/檔案）\n` +
              `- ${images} 張相關圖片\n` +
              `- 上述所有 RUN 的 AI / 檢查紀錄。\n\n此操作無法恢復！`
          )
        ) {
          return;
        }

        try {
          await apiFetch(`/api/dashboard/work-item/${wiId}`, {
            method: "DELETE",
          });
          await loadSiteDashboard();
        } catch (err) {
          alert("刪除工項失敗：" + err.message);
        }
        return;
      }

      if (btn.classList.contains("dash-delete-site")) {
        const siteId = Number(btn.dataset.siteId);
        const name = btn.dataset.siteName || "";
        const runs = Number(btn.dataset.runs || "0");
        const files = Number(btn.dataset.files || "0");
        const images = Number(btn.dataset.images || "0");

        if (
          !confirm(
            `⚠⚠⚠ 最高風險操作：刪除整個工地「${name}」（ID=${siteId}）\n\n` +
              `將一併刪除：\n` +
              `- ${runs} 個 RUN\n` +
              `- ${files} 個相關檔案（PDF/檔案）\n` +
              `- ${images} 張相關圖片\n` +
              `- 該工地下所有工項與檢查紀錄。\n\n` +
              `請再次確認：確定要永久刪除嗎？`
          )
        ) {
          return;
        }

        try {
          await apiFetch(`/api/dashboard/site/${siteId}`, {
            method: "DELETE",
          });
          await loadSiteDashboard();
        } catch (err) {
          alert("刪除工地失敗：" + err.message);
        }
        return;
      }
    });

    treeDiv.dataset.bound = "1";
  }
}

// ─────────────────────────────
// M5 模板管理用的小工具
// ─────────────────────────────

let currentTemplateEditingId = null;

// ─────────────────────────────
// M7：檢查執行 / 填寫結果（前端）
// ─────────────────────────────

function m7RenderRunTable(draft) {
  const sec = document.getElementById("m7-run-section");
  const meta = document.getElementById("m7-run-meta");
  const tbody = document.getElementById("m7-run-table-body");
  if (!sec || !meta || !tbody) return;

  const run = draft.run || {};
  const site = draft.site || {};
  const workItem = draft.work_item || {};
  const checklist = draft.checklist || {};

  const items = draft.items || draft.checklist_items || [];

  const imagesTop = draft.images || draft.photos || [];
  const recordsTop = draft.records || draft.run_items || draft.ai_records || [];

  const imgByItem = new Map();
  imagesTop.forEach((img) => {
    const key = img.checklist_item_id || img.item_id;
    if (!key) return;
    if (!imgByItem.has(key)) imgByItem.set(key, []);
    imgByItem.get(key).push(img);
  });

  const aiByItem = new Map();
  recordsTop.forEach((rec) => {
    const key = rec.checklist_item_id || rec.item_id;
    if (!key) return;
    aiByItem.set(key, rec);
  });

  meta.textContent = `工地：${site.name || run.site_id || ""}　工項：${
    workItem.name || run.work_item_id || ""
  }　檢查表：${checklist.name || ""}　日期：${
    run.run_date || run.created_at || ""
  }`;

  tbody.innerHTML = "";

  items.forEach((row, idx) => {
    const base = row.item || row;
    const itemId = base.id ?? row.item_id;
    const label = row.label ?? base.label ?? "";
    const standard = base.standard ?? row.standard ?? "";
    const phase = base.phase ?? row.phase ?? "none";

    const rec0 =
      Array.isArray(row.records) && row.records.length ? row.records[0] : null;

    let aiStatus, aiComment, manualStatus, manualComment, imgs;

    if (rec0) {
      aiStatus = row.auto_status ?? rec0.auto_status ?? "UNKNOWN";
      aiComment = row.auto_comment ?? rec0.auto_comment ?? "";

      manualStatus =
        rec0.manual_status ??
        rec0.final_status ??
        row.final_status ??
        "";
      manualComment =
        rec0.manual_comment ??
        rec0.final_comment ??
        row.final_comment ??
        "";

      imgs = rec0.images || row.images || [];
    } else {
      const aiRec = aiByItem.get(itemId) || {};
      imgs = imgByItem.get(itemId) || [];

      aiStatus =
        row.auto_status ||
        aiRec.auto_status ||
        aiRec.final_status ||
        "UNKNOWN";
      aiComment =
        row.auto_comment || aiRec.auto_comment || aiRec.final_comment || "";

      manualStatus =
        aiRec.manual_status || aiRec.final_status || row.final_status || "";
      manualComment =
        aiRec.manual_comment || aiRec.final_comment || row.final_comment || "";
    }

    const imgHtml =
      !imgs || imgs.length === 0
        ? ""
        : imgs
            .map((im) => {
              const url =
                im.url ||
                im.image_url ||
                (im.filename ? `/uploads/${im.filename}` : "");
              if (!url) return "";
              return `<div style="margin-bottom:4px;">
                        <img src="${url}" style="max-width:90px; max-height:60px; object-fit:cover; display:block; border:1px solid #cbd5e1; margin-bottom:2px;">
                        <small>${im.phase || ""}</small>
                      </div>`;
            })
            .join("");

    const tr = document.createElement("tr");
    tr.dataset.itemId = itemId;

    tr.innerHTML = `
      <td>${idx + 1}</td>
      <td>${label}</td>
      <td>${standard}</td>
      <td>${phase}</td>
      <td>
        <div>${aiStatus}</div>
        <small style="color:#64748b;">${aiComment || ""}</small>
      </td>
      <td>
        <select class="m7-manual-status" style="width:100%;">
          <option value="">（未填）</option>
          <option value="OK" ${manualStatus === "OK" ? "selected" : ""}>OK</option>
          <option value="DEFECT" ${manualStatus === "DEFECT" ? "selected" : ""}>DEFECT</option>
          <option value="UNKNOWN" ${manualStatus === "UNKNOWN" ? "selected" : ""}>UNKNOWN</option>
        </select>
      </td>
      <td>
        <textarea class="m7-manual-comment" rows="2" style="width:100%; box-sizing:border-box;">${
          manualComment || ""
        }</textarea>
      </td>
      <td>${imgHtml}</td>
    `;

    tbody.appendChild(tr);
  });

  sec.style.display = "block";
}

function m7CollectPayload() {
  const tbody = document.getElementById("m7-run-table-body");
  if (!tbody) return [];
  const rows = Array.from(tbody.querySelectorAll("tr"));
  return rows.map((tr) => {
    const itemId = Number(tr.dataset.itemId);
    const status = tr.querySelector(".m7-manual-status")?.value || "";
    const comment = tr.querySelector(".m7-manual-comment")?.value || "";
    return {
      checklist_item_id: itemId,
      manual_status: status || null,
      manual_comment: comment || null,
    };
  });
}

async function m7LoadRun(runId) {
  const sec = document.getElementById("m7-run-section");
  const meta = document.getElementById("m7-run-meta");
  const tbody = document.getElementById("m7-run-table-body");
  const status = document.getElementById("m7-save-status");
  if (sec) sec.style.display = "none";
  if (meta) meta.textContent = "";
  if (tbody) tbody.innerHTML = "";
  if (status) status.textContent = "";

  const resp = await apiFetch(`/api/checklist-runs/${runId}/draft`);
  const draft = resp.data || resp;
  m7RenderRunTable(draft);
}

async function m7SaveRun(runId) {
  const statusEl = document.getElementById("m7-save-status");
  if (statusEl) statusEl.textContent = "儲存中…";

  const items = m7CollectPayload();
  await apiFetch(`/api/checklist-runs/${runId}/items`, {
    method: "PUT",
    body: JSON.stringify({ items }),
  });

  if (statusEl) statusEl.textContent = "已儲存（後端已更新 checklist_run_items）";

  try {
    await m7LoadRun(runId);
  } catch (e) {
    console.error("重新載入 M7 run 失敗：", e);
  }
}

// ─────────────────────────────
// M7.5：圖片人工細部判讀 / 管理前端工具
// ─────────────────────────────

async function m7LoadImagesForRun(runId, phaseFilter) {
  const debugPre = document.getElementById("m7-image-detail-debug");
  const cardsContainer = document.getElementById("m7-image-cards");
  if (debugPre) debugPre.textContent = "";
  if (cardsContainer) cardsContainer.innerHTML = "";

  const params = new URLSearchParams();
  if (phaseFilter && phaseFilter !== "all") {
    params.set("phase", phaseFilter);
  }

  const url =
    `/api/images/run/${runId}` +
    (params.toString() ? `?${params.toString()}` : "");

  const resp = await apiFetch(url);
  const list = resp.data || resp || [];

  if (debugPre) {
    debugPre.textContent = JSON.stringify(list, null, 2);
  }
  if (!cardsContainer) return;

  list.forEach((row) => {
    const img = {
      id: row.id || row.image_id,
      site_id: row.site_id,
      work_item_id: row.work_item_id,
      checklist_run_id: row.checklist_run_id,
      checklist_item_id: row.checklist_item_id,
      phase: row.phase || "none",
      filename: row.filename,
      original_name: row.original_name,
      url: row.url || `/uploads/${row.filename}`,
      ai_status:
        (row.ai_status ||
          (row.analysis && row.analysis.status) ||
          "UNKNOWN") + "",
      ai_reason:
        row.ai_reason || (row.analysis && row.analysis.reason) || "",
      details: row.details || null,
    };

    const card = m7CreateImageCard(img, img.details || {});
    cardsContainer.appendChild(card);
  });
}

function m7CreateImageCard(img, details) {
  const card = document.createElement("div");
  card.className = "m7-img-card";
  card.style.border = "1px solid #e2e8f0";
  card.style.borderRadius = "12px";
  card.style.padding = "8px";
  card.style.background = "#ffffff";
  card.style.position = "relative";
  card.dataset.imageId = img.id;

  const safeDetails = details && typeof details === "object" ? details : {};
  const fields = Array.isArray(safeDetails.fields) ? safeDetails.fields : [];

  const aiStatusRaw = (img.ai_status || "UNKNOWN").toUpperCase();
  const aiReason = img.ai_reason || "";

  let dotColor = "#9ca3af";
  if (aiStatusRaw === "OK") dotColor = "#22c55e";
  if (aiStatusRaw === "DEFECT") dotColor = "#ef4444";
  if (aiStatusRaw === "WARNING") dotColor = "#f97316";

  card.innerHTML = `
    <div style="font-size:12px; color:#475569; margin-bottom:4px; display:flex; justify-content:space-between; gap:8px;">
      <div>
        圖片 #${img.id}　site_id: ${img.site_id}　work_item_id: ${img.work_item_id || "-"}<br>
        phase: ${img.phase || "none"}　checklist_item_id: ${img.checklist_item_id || "-"}
      </div>
      <div style="text-align:right; font-size:11px; color:#64748b;">
        <span>AI 判定：</span>
        <span style="
          display:inline-flex;
          align-items:center;
          gap:4px;
          font-weight:600;
        ">
          <span style="
            width:9px;
            height:9px;
            border-radius:999px;
            background:${dotColor};
            box-shadow:0 0 4px ${dotColor};
          "></span>
          <span>${aiStatusRaw}</span>
        </span>
      </div>
    </div>

    <div style="margin-bottom:6px; text-align:center;">
      <img src="${img.url}" style="max-width:100%; max-height:160px; object-fit:contain; border:1px solid #cbd5e1;">
    </div>

    <div style="font-size:11px; color:#64748b; margin-bottom:4px;">
      檔名：${img.original_name || img.filename}
    </div>

    ${
      aiReason
        ? `<div style="font-size:11px; color:#0f172a; background:#fef3c7; border-radius:6px; padding:6px; margin-bottom:6px;">
             <strong>AI 說明：</strong>${aiReason}
           </div>`
        : ""
    }

    <div class="m7-img-fields" style="border-top:1px dashed #e2e8f0; padding-top:6px; margin-top:4px;"></div>

    <div style="display:flex; justify-content:space-between; gap:4px; margin-top:6px;">
      <button type="button" class="m7-img-add-field" style="flex:1;">新增欄位</button>
      <button type="button" class="m7-img-save" style="flex:1;">儲存細部資料</button>
      <button type="button" class="m7-img-delete" style="flex:0 0 auto; color:#b91c1c;">刪除圖片</button>
    </div>
  `;

  const fieldsContainer = card.querySelector(".m7-img-fields");
  fields.forEach((f) => {
    m7AppendFieldRow(fieldsContainer, f);
  });

  const btnAdd = card.querySelector(".m7-img-add-field");
  const btnSave = card.querySelector(".m7-img-save");
  const btnDelete = card.querySelector(".m7-img-delete");

  if (btnAdd) {
    btnAdd.addEventListener("click", () => {
      m7AppendFieldRow(fieldsContainer, {
        label: "",
        type: "text",
        options: [],
        value: "",
      });
    });
  }

  if (btnSave) {
    btnSave.addEventListener("click", async () => {
      const imageId = Number(card.dataset.imageId);
      const payload = m7CollectDetailsFromCard(card);
      try {
        const resp = await apiFetch(`/api/images/${imageId}/details`, {
          method: "PUT",
          body: JSON.stringify({ details: payload }),
        });
        alert(`圖片 #${imageId} 細部資料已儲存`);
        const debugPre = document.getElementById("m7-image-detail-debug");
        if (debugPre) {
          debugPre.textContent = JSON.stringify(resp.data || resp, null, 2);
        }
      } catch (err) {
        alert("儲存失敗：" + err.message);
      }
    });
  }

  if (btnDelete) {
    btnDelete.addEventListener("click", async () => {
      const imageId = Number(card.dataset.imageId);
      if (
        !confirm(
          `確定要刪除圖片 #${imageId} 嗎？（會刪除 uploads 檔案與資料）`
        )
      )
        return;
      try {
        await apiFetch(`/api/images/${imageId}`, {
          method: "DELETE",
        });
        card.remove();
      } catch (err) {
        alert("刪除失敗：" + err.message);
      }
    });
  }

  return card;
}

function m7AppendFieldRow(container, field) {
  const row = document.createElement("div");
  row.className = "m7-img-field-row";
  row.style.display = "flex";
  row.style.flexWrap = "wrap";
  row.style.gap = "4px";
  row.style.alignItems = "center";
  row.style.marginBottom = "4px";

  const labelVal = field.label || "";
const typeVal = field.type || "text";
const optionsVal = Array.isArray(field.options)
  ? field.options.join(",")
  : field.options || "";
const valueVal = field.value;

row.innerHTML = `
  <input
    type="text"
    class="img-field-label"
    placeholder="欄位名稱，例如：鋼筋間距(mm)"
    value="${labelVal.replace(/"/g, '&quot;')}"
    style="flex: 2 1 120px; min-width:120px;"
  >

  <select class="img-field-type" style="flex: 0 0 90px;">
    <option value="text" ${typeVal === "text" ? "selected" : ""}>text</option>
    <option value="number" ${typeVal === "number" ? "selected" : ""}>number</option>
    <option value="select" ${typeVal === "select" ? "selected" : ""}>select</option>
    <option value="checkbox" ${typeVal === "checkbox" ? "selected" : ""}>checkbox</option>
  </select>

  <input
    type="text"
    class="img-field-options"
    placeholder="選項（逗號分隔，select 類型用）"
    value="${optionsVal.replace(/"/g, '&quot;')}"
    style="flex: 2 1 120px; min-width:120px;"
  >

  <span
    class="img-field-value-wrap"
    style="flex: 2 1 120px; min-width:120px;"
  ></span>

  <button
    type="button"
    class="img-field-remove"
    style="flex:0 0 auto;"
  >✕</button>
`;


  container.appendChild(row);

  const typeSelect = row.querySelector(".img-field-type");
  const valueWrap = row.querySelector(".img-field-value-wrap");
  const removeBtn = row.querySelector(".img-field-remove");

  function renderValueControl(currentType, currentValue, optionsStr) {
    valueWrap.innerHTML = "";
    const opts =
      optionsStr && optionsStr.trim()
        ? optionsStr
            .split(",")
            .map((s) => s.trim())
            .filter((s) => s)
        : [];

    if (currentType === "checkbox") {
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.className = "img-field-value";
      cb.checked = !!currentValue;
      valueWrap.appendChild(cb);
    } else if (currentType === "select" && opts.length) {
      const sel = document.createElement("select");
      sel.className = "img-field-value";
      opts.forEach((o) => {
        const opt = document.createElement("option");
        opt.value = o;
        opt.textContent = o;
        if (currentValue === o) opt.selected = true;
        sel.appendChild(opt);
      });
      valueWrap.appendChild(sel);
    } else {
      const input = document.createElement("input");
      input.type = currentType === "number" ? "number" : "text";
      input.className = "img-field-value";
      if (currentValue !== undefined && currentValue !== null) {
        input.value = String(currentValue);
      }
      valueWrap.appendChild(input);
    }
  }

  renderValueControl(typeVal, valueVal, optionsVal);

  typeSelect.addEventListener("change", () => {
    const typeNow = typeSelect.value;
    const optionsInput = row.querySelector(".img-field-options");
    renderValueControl(typeNow, "", optionsInput.value);
  });

  const optionsInput = row.querySelector(".img-field-options");
  optionsInput.addEventListener("blur", () => {
    const typeNow = typeSelect.value;
    if (typeNow === "select") {
      const valueInput = row.querySelector(".img-field-value");
      const currentValue = valueInput ? valueInput.value : "";
      renderValueControl(typeNow, currentValue, optionsInput.value);
    }
  });

  if (removeBtn) {
    removeBtn.addEventListener("click", () => {
      row.remove();
    });
  }
}

function m7CollectDetailsFromCard(card) {
  const rows = Array.from(card.querySelectorAll(".m7-img-field-row"));
  const fields = rows
    .map((row) => {
      const label =
        row.querySelector(".img-field-label")?.value.trim() || "";
      const type = row.querySelector(".img-field-type")?.value || "text";
      const optionsStr =
        row.querySelector(".img-field-options")?.value || "";
      const valueEl = row.querySelector(".img-field-value");

      if (!label) return null;

      const options =
        optionsStr && optionsStr.trim()
          ? optionsStr
              .split(",")
              .map((s) => s.trim())
              .filter((s) => s)
          : [];

      let value = null;
      if (!valueEl) {
        value = null;
      } else if (type === "checkbox") {
        value = !!valueEl.checked;
      } else if (type === "number") {
        const num = Number(valueEl.value);
        value = Number.isNaN(num) ? null : num;
      } else {
        value = valueEl.value;
      }

      return {
        label,
        type,
        options,
        value,
      };
    })
    .filter(Boolean);

  return { fields };
}

// ─────────────────────────────
// 歷史報告查詢：渲染 report history table
// ─────────────────────────────

// ─────────────────────────────
// 歷史報告查詢：渲染 report history table
// ─────────────────────────────
// ─────────────────────────────
// 歷史報告查詢：渲染 report history table
// ─────────────────────────────
function renderReportHistoryTable(list) {
  const tbody = document.getElementById("report-history-table-body");
  if (!tbody) return;

  tbody.innerHTML = "";

  if (!Array.isArray(list) || list.length === 0) {
    const tr = document.createElement("tr");
    // 表頭有 8 欄，所以 colspan 設 8
    tr.innerHTML =
      '<td colspan="8" style="text-align:center; color:#9ca3af;">目前沒有可顯示的檢查批次</td>';
    tbody.appendChild(tr);
    return;
  }

  list.forEach((row) => {
    const runId = row.run_id || row.id;
    const siteName = row.site_name || "";
    const workItemName = row.work_item_name || "";
    const checklistName = row.checklist_name || "";
    const dateStr = row.run_date || row.created_at || "";
    const status = row.status || "";

    // 後端 listReportHistory 會回傳 accuracy（0~1 的數字或 null）
    const accRaw =
      typeof row.accuracy === "number" ? row.accuracy : null;
    const accuracyText =
      accRaw != null ? `${(accRaw * 100).toFixed(1)}%` : "-";

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${runId}</td>
      <td>${siteName}</td>
      <td>${workItemName}</td>
      <td>${checklistName}</td>
      <td>${dateStr}</td>
      <td>${status}</td>
      <td>${accuracyText}</td>
      <td>
        <button type="button" class="report-open-pdf" data-run-id="${runId}">PDF →</button>
        <button type="button" class="report-open-docx" data-run-id="${runId}">WORD →</button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  if (!tbody.dataset.bound) {
    tbody.addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      const runId = btn.dataset.runId;
      if (!runId) return;

      if (btn.classList.contains("report-open-pdf")) {
        window.open(`/api/reports/checklist-run/${runId}/pdf`, "_blank");
      } else if (btn.classList.contains("report-open-docx")) {
        window.open(`/api/reports/checklist-run/${runId}/docx`, "_blank");
      }
    });
    tbody.dataset.bound = "1";
  }
}
// ================================
// M12：自動填表 (AutoForm)
// ================================

async function m12FetchJSON(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`HTTP ${res.status}: ${text}`);
  }
  return res.json();
}

// 載入最近的 RUN 清單（直接復用報告 history API）
async function m12LoadRuns() {
  const btn = document.getElementById("m12-load-runs-btn");
  const sel = document.getElementById("m12-run-select");
  const preview = document.getElementById("m12-preview-json");
  if (!btn || !sel) return;

  btn.disabled = true;
  btn.textContent = "載入中...";

  try {
    const data = await m12FetchJSON("/api/reports/history?limit=20");
    const list = data.data || [];

    sel.innerHTML = `<option value="">請選擇 Run...</option>`;

    for (const r of list) {
      const label = `RUN-${r.run_id}｜${r.site_name || "工地未填"}／${r.work_item_name || ""}／${r.checklist_name || ""}｜${r.run_date || r.created_at || ""}`;
      const opt = document.createElement("option");
      opt.value = r.run_id;
      opt.textContent = label;
      sel.appendChild(opt);
    }

    if (!list.length) {
      sel.innerHTML = `<option value="">目前沒有檢查批次</option>`;
    }

    if (preview) {
      preview.textContent = "（請先選擇一筆 Run，再按「取得自動填表預覽」）";
    }
  } catch (err) {
    console.error("m12LoadRuns error:", err);
    alert("載入 Run 清單失敗：" + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "載入最近 20 筆檢查批次";
  }
}

// 取得自動填表 JSON 預覽
async function m12PreviewAutoform() {
  const sel = document.getElementById("m12-run-select");
  const preview = document.getElementById("m12-preview-json");
  if (!sel || !preview) return;

  const runId = sel.value;
  if (!runId) {
    alert("請先選擇一筆 Run");
    return;
  }

  try {
    const data = await m12FetchJSON(`/api/autoform/run/${runId}/preview`);
    preview.textContent = JSON.stringify(data.data, null, 2);
  } catch (err) {
    console.error("m12PreviewAutoform error:", err);
    alert("取得自動填表預覽失敗：" + err.message);
  }
}

// 直接下載 Word 檔（用 location.href 觸發）
function m12DownloadDocx() {
  const sel = document.getElementById("m12-run-select");
  if (!sel) return;
  const runId = sel.value;
  if (!runId) {
    alert("請先選擇一筆 Run");
    return;
  }
  // 直接丟給後端產檔
  window.location.href = `/api/autoform/run/${runId}/docx`;
}

// ================================
// M12：事件綁定（在 DOMContentLoaded 裡面呼叫一次）
// ================================

function initM12() {
  const btnLoad = document.getElementById("m12-load-runs-btn");
  const btnPreview = document.getElementById("m12-preview-btn");
  const btnDownload = document.getElementById("m12-download-docx-btn");

  if (btnLoad) btnLoad.addEventListener("click", m12LoadRuns);
  if (btnPreview) btnPreview.addEventListener("click", m12PreviewAutoform);
  if (btnDownload) btnDownload.addEventListener("click", m12DownloadDocx);
}



function bindForms() {
  // 1. 建立工地
  const formSite = document.getElementById("form-create-site");
  if (formSite) {
    formSite.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(formSite);
      const body = {
        name: fd.get("name"),
        location: fd.get("location"),
      };
      try {
        await apiFetch("/api/sites", {
          method: "POST",
          body: JSON.stringify(body),
        });
        await refreshSites();
      } catch (err) {
        alert(err.message);
      }
    });
  }

  const btnRefreshSites = document.getElementById("btn-refresh-sites");
  if (btnRefreshSites) {
    btnRefreshSites.addEventListener("click", () => refreshSites());
  }

  // 2. 建立工項
  const formWorkItem = document.getElementById("form-create-work-item");
  if (formWorkItem) {
    formWorkItem.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(formWorkItem);
      const body = {
        site_id: Number(fd.get("site_id")) || null,
        name: fd.get("name"),
        trade: fd.get("trade"),
      };
      if (!body.site_id) {
        alert("請選擇 site_id");
        return;
      }
      try {
        await apiFetch("/api/work-items", {
          method: "POST",
          body: JSON.stringify(body),
        });
        await refreshWorkItems();
      } catch (err) {
        alert(err.message);
      }
    });
  }

  const btnRefreshWorkItems = document.getElementById(
    "btn-refresh-work-items"
  );
  if (btnRefreshWorkItems) {
    btnRefreshWorkItems.addEventListener("click", () =>
      refreshWorkItems()
    );
  }

  // 3. 建立 checklist_run
  const formRun = document.getElementById("form-create-run");
  if (formRun) {
    formRun.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(formRun);
      const body = {
        site_id: Number(fd.get("site_id")),
        work_item_id: Number(fd.get("work_item_id")),
        checklist_id: Number(fd.get("checklist_id")),
        run_date: fd.get("run_date") || null,
      };
      try {
        const resp = await apiFetch("/api/checklist-runs", {
          method: "POST",
          body: JSON.stringify(body),
        });
        setPre("run-created", resp.data || resp);
      } catch (err) {
        alert(err.message);
      }
    });
  }

  // 4. 查詢 checklist_run 草稿（純 debug）
  const formRunDraft = document.getElementById("form-get-run-draft");
  if (formRunDraft) {
    formRunDraft.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(formRunDraft);
      const runId = fd.get("runId");
      if (!runId) {
        alert("請輸入 runId");
        return;
      }
      try {
        const resp = await apiFetch(`/api/checklist-runs/${runId}/draft`);
        setPre("run-draft", resp.data || resp);
      } catch (err) {
        alert(err.message);
      }
    });
  }

  // 5. 上傳 PDF / 檔案 +（可選）自動依「每幾張一份」抽檢查表
  const formFiles = document.getElementById("form-upload-files");
  if (formFiles) {
    formFiles.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(formFiles);

      const photosPerInput = document.getElementById(
        "files-photos-per-checklist"
      );
      const photosPerChecklist = Number(
        (photosPerInput && photosPerInput.value) || "0"
      );

      try {
        const resp = await apiFetch("/api/files/upload", {
          method: "POST",
          body: fd,
        });
        const uploadData = resp.data || resp;
        setPre("files-upload-result", uploadData);

        if (!photosPerChecklist || photosPerChecklist <= 0) {
          return;
        }

        const rawList = Array.isArray(uploadData)
          ? uploadData
          : uploadData.files || uploadData.data || [];

        const fileIds = (rawList || [])
          .map((row) => row.file_id || row.id)
          .filter((id) => typeof id === "number" && id > 0);

        if (!fileIds.length) {
          console.warn(
            "[files-upload] 找不到任何 file_id，無法自動抽取檢查表"
          );
          return;
        }

        const extractResp = await apiFetch(
          "/api/checklists/extract-from-images",
          {
            method: "POST",
            body: JSON.stringify({
              file_ids: fileIds,
              group_size: photosPerChecklist,
            }),
          }
        );

        setPre(
          "checklist-extract-result",
          extractResp.data || extractResp
        );
      } catch (err) {
        alert(err.message);
      }
    });
  }

  // 6. 從檔案單筆抽取檢查表模板
  const formExtract = document.getElementById("form-extract-checklist");
  if (formExtract) {
    formExtract.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(formExtract);
      const fileId = fd.get("fileId");
      if (!fileId) {
        alert("請輸入 fileId");
        return;
      }
      try {
        const resp = await apiFetch(
          `/api/checklists/extract-from-file/${fileId}`,
          { method: "POST" }
        );
        setPre("checklist-extract-result", resp.data || resp);
      } catch (err) {
        alert(err.message);
      }
    });
  }

  // 7. 上傳圖片（影像分析）
  const formImages = document.getElementById("form-upload-images");
  if (formImages) {
    formImages.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(formImages);
      try {
        const resp = await apiFetch("/api/images/upload", {
          method: "POST",
          body: fd,
        });
        setPre("images-upload-result", resp.data || resp);
      } catch (err) {
        alert(err.message);
      }
    });
  }

  // ───────────── M7.5：圖片人工細部判讀 / 管理 ─────────────

  async function m75DoLoadImages() {
    const runInput = document.getElementById("m75-run-id");
    const phaseSelect = document.getElementById("m75-phase");

    const runId = Number((runInput && runInput.value) || "");
    const phase = (phaseSelect && phaseSelect.value) || "";

    if (!runId) {
      alert("請先輸入檢查執行編號（checklist_run_id）");
      return;
    }

    try {
      await m7LoadImagesForRun(runId, phase);
    } catch (err) {
      console.error("m7LoadImagesForRun error", err);
      alert("載入圖片失敗：" + err.message);
    }
  }

  const formM75 = document.getElementById("form-m7-image-tools");
  if (formM75) {
    formM75.addEventListener("submit", (e) => {
      e.preventDefault();
      m75DoLoadImages();
    });
  }

  const btnM75 = document.getElementById("btn-m7-load-images");
  if (btnM75) {
    btnM75.addEventListener("click", (e) => {
      e.preventDefault();
      m75DoLoadImages();
    });
  }

  // 8. 載入檢查表（編輯用）
  const formLoadChecklist = document.getElementById("form-load-checklist");
  if (formLoadChecklist) {
    formLoadChecklist.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(formLoadChecklist);
      const cid = fd.get("checklist_id");
      if (!cid) {
        alert("請先輸入 checklist_id");
        return;
      }
      await loadChecklistForEdit(cid);
    });
  }

  // 9. 儲存檢查表變更
  const btnSaveChecklist = document.getElementById("btn-save-checklist");
  if (btnSaveChecklist) {
    btnSaveChecklist.addEventListener("click", async (e) => {
      e.preventDefault();
      try {
        await saveChecklistEdits();
      } catch (err) {
        alert(err.message);
      }
    });
  }

  // 10. 新增檢查項目（前端空白一列）
  const btnAddItem = document.getElementById("btn-add-checklist-item");
  if (btnAddItem) {
    btnAddItem.addEventListener("click", (e) => {
      e.preventDefault();
      const container = document.getElementById("edit-checklist-items");
      if (!container) return;

      const count = container.querySelectorAll(".ck-item").length;
      const div = document.createElement("div");
      div.className = "ck-item";
      div.dataset.id = "";

      div.style.border = "1px solid #e2e8f0";
      div.style.borderRadius = "4px";
      div.style.padding = "6px";
      div.style.marginBottom = "6px";

      div.innerHTML = `
        <div style="display:flex; gap:8px; flex-wrap:wrap; alignitems:flex-end;">
          <div style="flex: 2 1 200px;">
            <label>標籤（label）
              <input type="text" class="ck-label" value="" style="width:100%; box-sizing:border-box;">
            </label>
          </div>
          <div style="flex: 2 1 200px;">
            <label>檢查標準（standard）
              <input type="text" class="ck-standard" value="" style="width:100%; box-sizing:border-box;">
            </label>
          </div>
          <div style="flex: 1 1 120px;">
            <label>輸入型別
              <select class="ck-input-type" style="width:100%;">
                <option value="text">text</option>
                <option value="select" selected>select</option>
                <option value="number">number</option>
                <option value="checkbox">checkbox</option>
              </select>
            </label>
          </div>
          <div style="flex: 1 1 160px;">
            <label>選項（逗號分隔）
              <input type="text" class="ck-options" value="OK,NG" style="width:100%; box-sizing:border-box;">
            </label>
          </div>
          <div style="flex: 0 0 80px;">
            <label>必填
              <input type="checkbox" class="ck-required" checked>
            </label>
          </div>
          <div style="flex: 0 0 100px;">
            <label>phase
              <select class="ck-phase" style="width:100%;">
                <option value="none" selected>none</option>
                <option value="pre">pre</option>
                <option value="mid">mid</option>
                <option value="post">post</option>
              </select>
            </label>
          </div>
          <div style="flex: 0 0 80px;">
            <label>順序
              <input type="number" class="ck-order" value="${count}" style="width:100%; box-sizing:border-box;">
            </label>
          </div>
          <div style="flex: 0 0 60px; text-align:right;">
            <button type="button" class="ck-delete-btn" style="margin-top:4px;">刪除</button>
          </div>
        </div>
      `;

      container.appendChild(div);
    });
  }

  // M12：工地總覽 Dashboard 按鈕
  const btnDash = document.getElementById("btn-load-site-dashboard");
  if (btnDash) {
    btnDash.addEventListener("click", async () => {
      try {
        await loadSiteDashboard();
      } catch (err) {
        alert("載入工地總覽失敗：" + err.message);
      }
    });
  }
  // 歷史報告查詢：載入最近 20 筆檢查批次
  const btnLoadReportHistory = document.getElementById(
    "btn-load-report-history"
  );
  if (btnLoadReportHistory) {
    btnLoadReportHistory.addEventListener("click", async () => {
      try {
        const resp = await apiFetch("/api/reports/history");
        const list = resp.data || resp;
        renderReportHistoryTable(list);
      } catch (err) {
        alert("載入歷史報告失敗：" + err.message);
      }
    });
  }

  // 11. 事件委派：點「刪除」就把那一列移除
  const itemsContainer = document.getElementById("edit-checklist-items");
  if (itemsContainer) {
    itemsContainer.addEventListener("click", (e) => {
      const target = e.target;
      if (target && target.classList.contains("ck-delete-btn")) {
        const row = target.closest(".ck-item");
        if (row) row.remove();
      }
    });
  }

  // ───────────── M5：模板管理 (/api/m5) ─────────────

  const btnM5List = document.getElementById("btn-m5-list");
  if (btnM5List) {
    btnM5List.addEventListener("click", async () => {
      try {
        const resp = await apiFetch("/api/m5/");
        setPre("m5-list", resp.data || resp);
      } catch (err) {
        alert(err.message);
      }
    });
  }

  const formM5Load = document.getElementById("form-m5-load");
  if (formM5Load) {
    formM5Load.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(formM5Load);
      const id = fd.get("template_id");
      if (!id) {
        alert("請輸入 template_id");
        return;
      }
      try {
        const resp = await apiFetch(`/api/m5/${id}`);
        const data = resp.data || resp;
        setPre("m5-load-result", data);

        currentTemplateEditingId = data.checklist.id;
        const sec = document.getElementById("m5-edit-section");
        if (sec) sec.style.display = "block";

        const nameInput = document.getElementById("m5-edit-name");
        const descInput = document.getElementById("m5-edit-desc");
        const itemsTextarea = document.getElementById("m5-edit-items");
        if (nameInput) nameInput.value = data.checklist.name || "";
        if (descInput) descInput.value = data.checklist.description || "";
        if (itemsTextarea)
          itemsTextarea.value = JSON.stringify(
            data.items || [],
            null,
            2
          );
      } catch (err) {
        alert(err.message);
      }
    });
  }

  const btnM5Save = document.getElementById("btn-m5-save");
  if (btnM5Save) {
    btnM5Save.addEventListener("click", async () => {
      if (!currentTemplateEditingId) {
        alert("請先載入模板");
        return;
      }
      const id = currentTemplateEditingId;
      const nameInput = document.getElementById("m5-edit-name");
      const descInput = document.getElementById("m5-edit-desc");
      const itemsTextarea = document.getElementById("m5-edit-items");

      const name = nameInput ? nameInput.value : "";
      const description = descInput ? descInput.value : "";

      let items = [];
      try {
        items = JSON.parse(itemsTextarea.value);
        if (!Array.isArray(items)) throw new Error();
      } catch {
        alert("items JSON 格式錯誤，請確認是陣列，例如 [ { ... }, ... ]");
        return;
      }

      try {
        await apiFetch(`/api/m5/${id}`, {
          method: "PUT",
          body: JSON.stringify({ name, description }),
        });

        const resp = await apiFetch(`/api/m5/${id}/items`, {
          method: "PUT",
          body: JSON.stringify({ items }),
        });

        alert("模板已更新！");
        setPre("m5-load-result", resp.data || resp);
      } catch (err) {
        alert(err.message);
      }
    });
  }

  const formM5Clone = document.getElementById("form-m5-clone");
  if (formM5Clone) {
    formM5Clone.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(formM5Clone);
      const id = fd.get("template_id");
      const newName = fd.get("new_name");
      if (!id) {
        alert("請輸入來源 template_id");
        return;
      }
      try {
        const resp = await apiFetch(`/api/m5/${id}/clone`, {
          method: "POST",
          body: JSON.stringify({ name: newName || undefined }),
        });
        setPre("m5-clone-result", resp.data || resp);
      } catch (err) {
        alert(err.message);
      }
    });
  }

  // ───────────── M8：分析摘要 (/api/m8) ─────────────

  const formM8Summary = document.getElementById("form-m8-summary");
  if (formM8Summary) {
    formM8Summary.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(formM8Summary);
      const runId = fd.get("run_id");
      if (!runId) {
        alert("請輸入 run_id");
        return;
      }
      try {
        const resp = await apiFetch(`/api/m8/run/${runId}/summary`);
        setPre("m8-summary-result", resp.data || resp);
      } catch (err) {
        alert(err.message);
      }
    });
  }

  document
    .getElementById("m8-ai-eval-btn")
    ?.addEventListener("click", async () => {
      const inputM8 = document.getElementById("m8-checklist-run-id");
      const inputM75 = document.getElementById("m75-run-id");
      const inputM7 = document.querySelector(
        "#form-m7-load-run input[name='run_id']"
      );

      const raw = (
        (inputM8 && inputM8.value) ||
        (inputM75 && inputM75.value) ||
        (inputM7 && inputM7.value) ||
        ""
      ).trim();

      const runId = Number(raw);
      if (!runId) {
        alert("請先輸入 / 選擇檢查執行編號（checklist_run_id）");
        return;
      }

      if (
        !confirm(
          "確定要根據目前圖片與細節，請 AI 自動判定一次嗎？（會覆蓋 auto_status / auto_comment）"
        )
      )
        return;

      try {
        await apiFetch(`/api/checklist-runs/${runId}/ai-eval`, {
          method: "POST",
          body: JSON.stringify({}),
        });

        try {
          await m7LoadRun(runId);
        } catch (e) {
          console.error("重新載入 M7 run 失敗：", e);
        }

        try {
          await m7LoadImagesForRun(runId, "all");
        } catch (e) {
          console.error("重新載入圖片失敗：", e);
        }

        alert("AI 自動判定完成，檢查項目與圖片已重新載入。");
      } catch (err) {
        console.error(err);
        alert("AI 判定過程發生錯誤：" + err.message);
      }
    });

  // ───────────── M9：報表匯出 (/api/m9) ─────────────

  const formM9Json = document.getElementById("form-m9-json");
  if (formM9Json) {
    formM9Json.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(formM9Json);
      const runId = fd.get("run_id");
      if (!runId) {
        alert("請輸入 run_id");
        return;
      }
      try {
        const resp = await apiFetch(`/api/m9/run/${runId}/json`);
        setPre("m9-json-result", resp.data || resp);
      } catch (err) {
        alert(err.message);
      }
    });
  }

  const formM9Text = document.getElementById("form-m9-text");
  if (formM9Text) {
    formM9Text.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(formM9Text);
      const runId = fd.get("run_id");
      if (!runId) {
        alert("請輸入 run_id");
        return;
      }
      try {
        const resp = await apiFetch(`/api/m9/run/${runId}/text`);
        setPre("m9-text-result", resp.data || resp);
      } catch (err) {
        alert(err.message);
      }
    });
  }

  // ───────────── M10：專家覆核 (/api/m10) ─────────────

  const formM10Complete = document.getElementById("form-m10-complete");
  if (formM10Complete) {
    formM10Complete.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(formM10Complete);
      const runId = fd.get("run_id");
      if (!runId) {
        alert("請輸入 run_id");
        return;
      }
      try {
        const resp = await apiFetch(`/api/m10/run/${runId}/complete`, {
          method: "POST",
        });
        setPre("m10-complete-result", resp.data || resp);
      } catch (err) {
        alert(err.message);
      }
    });
  }

  const formM10Review = document.getElementById("form-m10-review");
  if (formM10Review) {
    formM10Review.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(formM10Review);
      const recordId = fd.get("record_id");
      if (!recordId) {
        alert("請輸入 record_id");
        return;
      }
      const body = {
        final_status: fd.get("final_status") || null,
        final_comment: fd.get("final_comment") || null,
      };
      try {
        const resp = await apiFetch(`/api/m10/record/${recordId}`, {
          method: "POST",
          body: JSON.stringify(body),
        });
        setPre("m10-review-result", resp.data || resp);
      } catch (err) {
        alert(err.message);
      }
    });
  }

  // ───────────── M11：自我學習 (/api/m11) ─────────────

  const formM11Suggest = document.getElementById("form-m11-suggest");
  if (formM11Suggest) {
    formM11Suggest.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(formM11Suggest);
      const runId = fd.get("run_id");
      if (!runId) {
        alert("請輸入 run_id");
        return;
      }
      try {
        const resp = await apiFetch(
          `/api/m11/suggestions/run/${runId}`
        );
        setPre("m11-suggest-result", resp.data || resp);
      } catch (err) {
        alert(err.message);
      }
    });
  }

  const formM11Feedback = document.getElementById("form-m11-feedback");
  if (formM11Feedback) {
    formM11Feedback.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(formM11Feedback);
      const body = {
        run_id: fd.get("run_id") || null,
        checklist_id: fd.get("checklist_id") || null,
        message: fd.get("message"),
        rating: fd.get("rating") || null,
      };
      if (!body.message) {
        alert("message 必填");
        return;
      }
      try {
        const resp = await apiFetch(`/api/m11/feedback`, {
          method: "POST",
          body: JSON.stringify(body),
        });
        setPre("m11-feedback-result", resp.data || resp);
      } catch (err) {
        alert(err.message);
      }
    });
  }

  // ───────────── M7：載入 / 儲存檢查結果 ─────────────

  const formM7 = document.getElementById("form-m7-load-run");
  if (formM7) {
    formM7.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(formM7);
      const runId = fd.get("run_id");
      if (!runId) {
        alert("請輸入 run_id");
        return;
      }
      try {
        await m7LoadRun(runId);
      } catch (err) {
        alert(err.message);
      }
    });
  }

  const btnM7Save = document.getElementById("m7-btn-save-run");
  if (btnM7Save) {
    btnM7Save.addEventListener("click", async () => {
      const form = document.getElementById("form-m7-load-run");
      if (!form) return;
      const fd = new FormData(form);
      const runId = fd.get("run_id");
      if (!runId) {
        alert("請先載入 run");
        return;
      }
      try {
        await m7SaveRun(runId);
      } catch (err) {
        alert(err.message);
      }
    });
  }

  // ───────────── M7.5：圖片人工細部判讀 / 管理（另一組 filter） ─────────────

  const formM7Img = document.getElementById("form-m7-image-filter");
  if (formM7Img) {
    formM7Img.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(formM7Img);
      const runId = fd.get("run_id");
      const phase = fd.get("phase") || "all";

      if (!runId) {
        alert("請輸入 checklist_run_id");
        return;
      }

      try {
        await m7LoadImagesForRun(runId, phase);
      } catch (err) {
        alert("載入圖片失敗：" + err.message);
      }
    });
  }

  // ───────────── 產生檢查報告 PDF (/api/reports/...) ─────────────

  const formReport = document.getElementById("form-generate-report");
  if (formReport) {
    formReport.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(formReport);
      const runId = fd.get("runId");
      if (!runId) {
        alert("請先輸入 checklist_run_id");
        return;
      }
      window.open(`/api/reports/checklist-run/${runId}/pdf`, "_blank");
    });
  }
}

// 下載 Word 報告（.docx）
const btnReportDocx = document.getElementById("btn-generate-report-docx");
if (btnReportDocx) {
  btnReportDocx.addEventListener("click", () => {
    const inputM7 = document.querySelector(
      "#form-m7-load-run input[name='run_id']"
    );
    const inputM9 = document.querySelector(
      "#form-generate-report input[name='runId']"
    );

    const raw = (inputM7?.value || inputM9?.value || "").trim();
    const runId = Number(raw);

    if (!runId) {
      alert("請先輸入檢查批次編號（run_id）");
      return;
    }

    window.open(`/api/reports/checklist-run/${runId}/docx`, "_blank");
  });
}

// DOM 載入完成後，初始化
document.addEventListener("DOMContentLoaded", () => {
  bindForms();
  refreshSites();
  refreshWorkItems();
  initM12(); 
});
