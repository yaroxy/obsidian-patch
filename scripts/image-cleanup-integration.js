(async (app, { leaf, runId, report, wait, checkpoint }) => {
  const vault = app.vault;
  const root = "Patch Image Cleanup Tests/" + runId;
  const path = suffix => root + "/" + runId + "-" + suffix;
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+yKZkAAAAASUVORK5CYII=", "base64");
  const cases = ["move", "system", "keep", "new-ref", "rename", "cover", "canvas", "embedded", "space name"];
  const imagePath = name => path(name + ".png");
  const trashPath = ".trash/" + runId + "-move.png";
  const check = (ok, message) => { if (!ok) throw Error(message); report.checks.push(message); };
  async function until(fn, label) {
    const deadline = Date.now() + 20000;
    while (!fn()) { checkpoint(); if (Date.now() > deadline) throw Error(label); await wait(40); }
  }
  const modal = () => document.querySelector(".obsidian-patch-image-cleanup-modal");
  const choice = name => modal()?.querySelector('input[aria-label="' + imagePath(name) + '"]');
  const button = text => [...modal().querySelectorAll("button")].find(b => b.textContent.startsWith(text));
  async function open() {
    app.commands.executeCommandById("patches:review-unused-images");
    await until(() => choice("move"), "Cleanup results did not arrive: " + (modal()?.textContent ?? ""));
  }
  const manager = app.fileManager;
  const trash = manager.trashFile;
  const getOption = manager.getTrashOption;
  const systemTrash = vault.adapter.trashSystem;
  const vaultTrash = vault.trash;
  let option = "none";
  let calls = 0;
  const read = vault.read;
  const created = await vault.createFolder(root);
  if (await vault.adapter.exists(trashPath)) throw Error("Fixture trash path must be new");
  try {
    for (const name of cases) await vault.createBinary(imagePath(name), Uint8Array.from(png).buffer);
    const note = await vault.create(path("article.md"), [
      "---", 'patch-publisher-cover: "' + imagePath("cover") + '"', "---",
      "![route](" + encodeURI(imagePath("space name")) + ")", "![[" + imagePath("embedded") + "]]",
    ].join("\n"));
    await vault.create(path("map.canvas"), JSON.stringify({ nodes: [{ id: "a", type: "file", file: imagePath("canvas"), x: 0, y: 0, height: 10, width: 10 }], edges: [] }));
    await leaf.openFile(note);
    // Guard even against a regression that selects images outside this test.
    manager.getTrashOption = () => option;
    vault.trash = (file, system) => {
      if (file.path !== imagePath("move") || system !== false || option !== "local") throw Error("Unexpected vault trash target");
      return vaultTrash.call(vault, file, system);
    };
    // Exercise Obsidian's system-trash routing without adding a fixture to the user's OS trash.
    vault.adapter.trashSystem = async target => {
      if (option !== "system" || target !== imagePath("system")) throw Error("Unexpected system trash target");
      await vault.adapter.rename(target, path("recovered.bin"));
      return true;
    };
    manager.trashFile = async file => {
      calls++;
      if (option === "system" && file.path === imagePath("move")) return false; // Host declined the move.
      if (!((option === "local" && file.path === imagePath("move")) || (option === "system" && file.path === imagePath("system")))) throw Error("Unexpected trash operation: " + file.path);
      return trash.call(manager, file);
    };
    await open();
    check(!!choice("keep") && !choice("cover") && !choice("canvas") && !choice("embedded") && !choice("space name"), "Preview protects frontmatter, Canvas, wiki embeds and encoded Markdown paths");
    check(button("Move to trash").disabled && !choice("move").checked, "Every image starts unselected");
    const thumb = choice("move").parentElement.querySelector("button");
    thumb.click();
    await until(() => document.querySelector(".obsidian-patch-image-cleanup-full")?.naturalWidth > 0, "Full image preview");
    document.querySelector(".obsidian-patch-image-cleanup-full").closest(".modal").querySelector(".modal-header-button, .modal-close-button").click();
    check(!choice("move").checked, "Opening the full-size preview preserves the selection");
    choice("move").click();
    button("Close").click();
    check(!!vault.getFileByPath(imagePath("move")), "Closing after selecting an image keeps the file");
    await open();
    choice("move").click();
    button("Move to trash").click();
    await until(() => modal()?.textContent.includes("Choose system trash"), "Missing recoverable trash warning");
    check(!calls && !!vault.getFileByPath(imagePath("move")), "Permanent deletion is blocked before invoking the host API");
    option = "system";
    button("Refresh").click();
    await until(() => choice("move"), "Refresh after changing the trash preference");
    choice("move").click();
    button("Move to trash").click();
    await until(() => modal()?.textContent.includes("Could not move"), "Failed system trash operation");
    check(calls === 1 && modal().textContent.includes("Moved 0 to trash. Kept 1") && !!vault.getFileByPath(imagePath("move")), "A declined system trash operation keeps the file and reports zero moves");
    choice("system").click();
    button("Move to trash").click();
    await until(() => modal()?.textContent.includes("Moved 1 to trash. Kept 0"), "System trash routing");
    check(Buffer.from(await vault.adapter.readBinary(path("recovered.bin"))).equals(png), "The host routes the selected image to its system trash adapter");
    option = "local";
    button("Refresh").click();
    await until(() => choice("move"), "Refresh after a failed move");
    choice("move").click();
    vault.read = file => file === note ? Promise.reject(Error("Fixture read failure")) : read.call(vault, file);
    button("Move to trash").click();
    await until(() => modal()?.textContent.includes("Could not read"), "Unreadable source did not stop cleanup");
    vault.read = read;
    check(!!vault.getFileByPath(imagePath("move")), "A source read failure blocks moving any selected image");
    button("Refresh").click();
    await until(() => choice("move"), "Refresh did not return candidates");
    for (const name of ["move", "new-ref", "rename"]) choice(name).click();
    await vault.rename(vault.getFileByPath(imagePath("rename")), path("renamed.png"));
    const editor = leaf.view.editor;
    editor.replaceRange("\n![[" + imagePath("new-ref") + "]]\n", editor.offsetToPos(editor.getValue().length));
    check(button("Move to trash").textContent.includes("(3)"), "Only the three selected fixture images are queued");
    button("Move to trash").click();
    await until(() => modal()?.textContent.includes("Moved 1 to trash. Kept 2"), "Cleanup did not revalidate the selection");
    check(!!vault.getFileByPath(imagePath("new-ref")) && !!vault.getFileByPath(path("renamed.png")) && !!vault.getFileByPath(imagePath("keep")), "Newly linked, renamed and unselected images survive cleanup");
    check(!vault.getFileByPath(imagePath("move")) && Buffer.from(await vault.adapter.readBinary(trashPath)).equals(png), "The selected image is recoverable byte-for-byte from the vault trash");
  } finally {
    manager.trashFile = trash;
    manager.getTrashOption = getOption;
    vault.adapter.trashSystem = systemTrash;
    vault.trash = vaultTrash;
    vault.read = read;
    document.querySelector(".obsidian-patch-image-cleanup-full")?.closest(".modal")?.querySelector(".modal-header-button, .modal-close-button")?.click();
    if (modal()) button("Close").click();
    await leaf.view.save?.();
    if (await vault.adapter.exists(trashPath)) await vault.adapter.remove(trashPath);
    await vault.delete(created, true);
  }
})
