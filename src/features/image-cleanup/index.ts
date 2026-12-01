import { Component, Modal, Notice, TFolder, type App, type FileManager, type Plugin, type TAbstractFile } from "obsidian";
import { isReferenceSource, sameImage, scanUnusedImages, type ImageCandidate } from "./scan";

class ImageCleanupModal extends Modal {
  private readonly events = new Component();
  private revision = 0;
  private closed = false;
  private busy = false;
  private candidates: ImageCandidate[] = [];
  private selected = new Set<string>();
  private readonly trashing = new WeakSet<TAbstractFile>();
  private status!: HTMLElement;
  private list!: HTMLElement;
  private move!: HTMLButtonElement;
  private refresh!: HTMLButtonElement;
  private selectAll!: HTMLInputElement;
  private preview?: Modal;

  constructor(app: App, private readonly finished: () => void) { super(app); }

  onOpen(): void {
    this.setTitle("Review unused images");
    this.modalEl.addClass("obsidian-patch-image-cleanup-modal");
    this.contentEl.createEl("p", { text: "Select images to move to your configured trash. Images used outside the vault or by plugin settings may appear here." });
    this.status = this.contentEl.createDiv({ attr: { role: "status" } });
    const controls = this.contentEl.createDiv({ cls: "obsidian-patch-image-cleanup-controls" });
    const all = controls.createEl("label");
    this.selectAll = all.createEl("input", { type: "checkbox" });
    all.appendText("Select all");
    this.selectAll.onchange = () => {
      this.selected = new Set(this.selectAll.checked ? this.candidates.map(image => image.path) : []);
      this.renderRows();
    };
    this.refresh = controls.createEl("button", { text: "Refresh" });
    this.refresh.onclick = () => void this.review();
    this.list = this.contentEl.createDiv({ cls: "obsidian-patch-image-cleanup-list" });
    const footer = this.contentEl.createDiv({ cls: "modal-button-container" });
    footer.createEl("button", { text: "Close" }).onclick = () => this.close();
    this.move = footer.createEl("button", { cls: "mod-warning" });
    this.move.onclick = () => void this.moveSelected();
    this.events.load();
    const { vault, workspace } = this.app;
    const sourceChanged = (file: TAbstractFile) => {
      if (file instanceof TFolder || isReferenceSource(file.path)) this.revision++;
    };
    this.events.registerEvent(vault.on("create", sourceChanged));
    this.events.registerEvent(vault.on("modify", sourceChanged));
    this.events.registerEvent(vault.on("delete", file => { if (!this.trashing.has(file)) sourceChanged(file); }));
    this.events.registerEvent(vault.on("rename", (file, before) => {
      if (file instanceof TFolder || isReferenceSource(file.path) || isReferenceSource(before)) this.revision++;
    }));
    this.events.registerEvent(workspace.on("editor-change", () => this.revision++));
    void this.review();
  }

  onClose(): void {
    this.closed = true;
    this.preview?.close();
    this.events.unload();
    this.finished();
  }

  private controls(): void {
    this.refresh.disabled = this.busy;
    this.selectAll.disabled = this.busy || !this.candidates.length;
    this.selectAll.checked = this.candidates.length > 0 && this.selected.size === this.candidates.length;
    this.selectAll.indeterminate = this.selected.size > 0 && !this.selectAll.checked;
    this.move.disabled = this.busy || !this.selected.size;
    this.move.setText("Move to trash (" + this.selected.size + ")");
  }

  private renderRows(): void {
    this.list.empty();
    for (const [index, image] of this.candidates.entries()) {
      const row = this.list.createDiv({ cls: "obsidian-patch-image-cleanup-row" });
      const choice = row.createEl("input", { type: "checkbox" });
      choice.id = "obsidian-patch-image-cleanup-choice-" + index;
      choice.checked = this.selected.has(image.path);
      choice.disabled = this.busy;
      choice.setAttribute("aria-label", image.path);
      choice.onchange = () => {
        if (choice.checked) this.selected.add(image.path); else this.selected.delete(image.path);
        this.controls();
      };
      const thumbnail = row.createEl("button", { cls: "obsidian-patch-image-cleanup-thumbnail", attr: { "aria-label": "Preview " + image.path } });
      const url = this.app.vault.getResourcePath(image.file);
      thumbnail.createEl("img", { attr: { src: url, alt: "", loading: "lazy" } });
      thumbnail.onclick = () => {
        const preview = this.preview = new Modal(this.app);
        preview.setTitle(image.file.name);
        preview.contentEl.createEl("img", { cls: "obsidian-patch-image-cleanup-full", attr: { src: url, alt: image.path } });
        preview.contentEl.createEl("p", { text: image.path });
        preview.onClose = () => { this.preview = undefined; };
        preview.open();
      };
      const caption = row.createEl("label", { attr: { for: choice.id } });
      caption.createEl("strong", { text: image.file.name });
      caption.createEl("small", { text: image.path });
    }
    this.controls();
  }

  private guard(revision: number): void {
    if (this.closed || this.revision !== revision) throw new Error("The vault changed during the scan. Refresh to review again.");
  }

  private async review(): Promise<void> {
    if (this.busy || this.closed) return;
    this.busy = true;
    this.candidates = [];
    this.selected.clear();
    this.status.setText("Checking image references…");
    this.renderRows();
    const revision = this.revision;
    try {
      this.candidates = await scanUnusedImages(this.app, () => this.guard(revision));
      this.status.setText(this.candidates.length ? this.candidates.length + " images available to review." : "No unused images found.");
    } catch (error) {
      this.status.setText(String(error));
    } finally {
      this.busy = false;
      if (!this.closed) this.renderRows();
    }
  }

  private async moveSelected(): Promise<void> {
    if (this.busy || !this.selected.size) return;
    this.busy = true;
    const requested = this.candidates.filter(image => this.selected.has(image.path));
    this.status.setText("Rechecking selected images…");
    this.renderRows();
    const revision = this.revision;
    let moved = 0;
    let problem = "";
    try {
      const eligible = await scanUnusedImages(this.app, () => this.guard(revision), requested);
      // Obsidian exposes the effective trash mode at runtime. Only proceed when it confirms a recoverable destination.
      const manager: FileManager & { getTrashOption?: () => unknown } = this.app.fileManager;
      for (const image of eligible) {
        this.guard(revision);
        if (!sameImage(image, this.app)) continue;
        const mode = manager.getTrashOption?.();
        if (mode !== "local" && mode !== "system") {
          throw new Error("Choose system trash or Obsidian trash in Settings → Files and links → Deleted files, then refresh.");
        }
        this.trashing.add(image.file);
        try {
          const result: unknown = await manager.trashFile(image.file);
          if (result === false) throw new Error();
        }
        catch {
          this.trashing.delete(image.file);
          throw new Error("Could not move " + image.path + ".");
        }
        moved++;
      }
    } catch (error) { problem = error instanceof Error ? error.message : String(error); }
    finally {
      this.busy = false;
      const message = "Moved " + moved + " to trash. Kept " + (requested.length - moved) + " of the selected images.";
      if (this.closed) { if (moved) new Notice(message); }
      else {
        this.candidates = this.candidates.filter(image => !this.selected.has(image.path) && sameImage(image, this.app));
        this.selected.clear();
        this.renderRows();
        this.status.setText([message, problem || (moved < requested.length ? "Refresh to review current references." : "")].filter(Boolean).join(" "));
      }
    }
  }
}

export function registerImageCleanup(plugin: Plugin): void {
  let modal: ImageCleanupModal | undefined;
  plugin.addCommand({
    id: "review-unused-images", name: "Review unused images",
    callback: () => {
      if (modal) return;
      modal = new ImageCleanupModal(plugin.app, () => { modal = undefined; });
      modal.open();
    },
  });
  plugin.register(() => modal?.close());
}
