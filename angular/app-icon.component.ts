import {
  Component,
  Inject,
  InjectionToken,
  Input,
  Optional,
  ViewEncapsulation,
} from "@angular/core";
import { DomSanitizer, type SafeHtml } from "@angular/platform-browser";
import {
  ACTIVE_ICON_SVGS,
  PLACEHOLDER_ICON_SVG,
  type IconName,
} from "../icons-registry";

/**
 * Internal design-system tone token for code-a-ton components ONLY.
 * Consumers must never override icon size, color, or styles.
 */
export type InternalIconTone = "default" | "disabled" | "filled";

export const CODE_A_TON_ICON_TONE = new InjectionToken<InternalIconTone>(
  "CODE_A_TON_ICON_TONE",
);

function applyInternalTone(svg: string, tone: InternalIconTone): string {
  if (tone === "default") return svg;
  const targetColor = tone === "disabled" ? "#9CA3AF" : "#FFFFFF";
  return svg
    .replace(/fill="(?!none)[^"]*"/gi, `fill="${targetColor}"`)
    .replace(/stroke="(?!none)[^"]*"/gi, `stroke="${targetColor}"`);
}

@Component({
  selector: "app-icon",
  standalone: true,
  encapsulation: ViewEncapsulation.Emulated,
  template: `
    <span
      class="icon-lib-host"
      [attr.data-icon-name]="placeholder ? null : name"
      [attr.data-icon-placeholder]="placeholder ? 'true' : null"
      [attr.data-request-id]="placeholder ? requestId : null"
      [attr.data-icon-tone]="tone"
      [attr.role]="label ? 'img' : null"
      [attr.aria-label]="label || null"
      [attr.aria-hidden]="label ? null : 'true'"
      [innerHTML]="safeSvg"
    ></span>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
        width: 16px;
        height: 16px;
        min-width: 16px;
        min-height: 16px;
        max-width: 16px;
        max-height: 16px;
        flex-shrink: 0;
        line-height: 0;
      }
      .icon-lib-host {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 16px;
        height: 16px;
      }
    `,
  ],
})
export class AppIconComponent {
  /** Active icon name only (never deprecated). */
  @Input() name?: IconName;
  /** Optional accessible label. Omit for decorative icons (aria-hidden="true"). */
  @Input() label?: string;
  /** Dedicated placeholder mode — requires verified requestId. */
  @Input() placeholder = false;
  @Input() requestId?: string;

  readonly tone: InternalIconTone;

  constructor(
    private readonly sanitizer: DomSanitizer,
    @Optional() @Inject(CODE_A_TON_ICON_TONE) injectedTone: InternalIconTone | null,
  ) {
    this.tone = injectedTone ?? "default";
  }

  get safeSvg(): SafeHtml {
    let rawSvg: string;
    if (this.placeholder) {
      if (!this.requestId || !this.requestId.trim()) {
        throw new Error(
          "[Icon Library] <app-icon placeholder> requires a verified requestId.",
        );
      }
      rawSvg = PLACEHOLDER_ICON_SVG;
    } else {
      if (!this.name || !ACTIVE_ICON_SVGS[this.name]) {
        throw new Error(
          `[Icon Library] Unknown or deprecated icon "${String(this.name)}".`,
        );
      }
      rawSvg = ACTIVE_ICON_SVGS[this.name];
    }
    return this.sanitizer.bypassSecurityTrustHtml(
      applyInternalTone(rawSvg, this.tone),
    );
  }
}
