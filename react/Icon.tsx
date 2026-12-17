import React, { createContext, useContext } from "react";
import {
  ACTIVE_ICON_SVGS,
  PLACEHOLDER_ICON_SVG,
  type IconName,
} from "../icons-registry";

/**
 * Internal design-system tone context.
 * ONLY design-system components (eManager / code-a-ton) may provide this context:
 * - "default": exact Figma colors (standalone icons and icons next to link text)
 * - "disabled": recolors every icon (including colored ones) to disabled grey
 * - "filled": recolors icons to white on filled surfaces
 * No hover or active color changes are allowed.
 */
export type InternalIconTone = "default" | "disabled" | "filled";

export const InternalIconToneContext = createContext<InternalIconTone>("default");

export type IconProps =
  | {
      /** Active icon name from Icon Library (deprecated icons are disallowed at compile time). */
      name: IconName;
      /** Optional accessible label. If omitted -> aria-hidden="true"; if provided -> role="img" + aria-label. */
      label?: string;
      placeholder?: never;
      requestId?: never;
    }
  | {
      /** Dedicated placeholder mode for missing icons — requires a verified Wrike/fallback requestId. */
      placeholder: true;
      requestId: string;
      label?: string;
      name?: never;
    };

function applyInternalTone(svg: string, tone: InternalIconTone): string {
  if (tone === "default") return svg;
  const targetColor = tone === "disabled" ? "#9CA3AF" : "#FFFFFF";
  return svg
    .replace(/fill="(?!none)[^"]*"/gi, `fill="${targetColor}"`)
    .replace(/stroke="(?!none)[^"]*"/gi, `stroke="${targetColor}"`);
}

export function Icon(props: IconProps): React.ReactElement {
  const tone = useContext(InternalIconToneContext);

  let rawSvg: string;
  let dataAttr: Record<string, string>;

  if (props.placeholder) {
    if (!props.requestId || !props.requestId.trim()) {
      throw new Error(
        "[Icon Library] Placeholder icon requires a verified Wrike or fallback requestId.",
      );
    }
    rawSvg = PLACEHOLDER_ICON_SVG;
    dataAttr = {
      "data-icon-placeholder": "true",
      "data-request-id": props.requestId.trim(),
    };
  } else {
    const found = ACTIVE_ICON_SVGS[props.name];
    if (!found) {
      throw new Error(
        `[Icon Library] Unknown or deprecated icon "${String(props.name)}". Only active icons are permitted.`,
      );
    }
    rawSvg = found;
    dataAttr = { "data-icon-name": props.name };
  }

  const renderedSvg = applyInternalTone(rawSvg, tone);
  const a11yProps = props.label
    ? { role: "img" as const, "aria-label": props.label }
    : { "aria-hidden": true as const };

  return (
    <span
      {...dataAttr}
      {...a11yProps}
      data-icon-tone={tone}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: "16px",
        height: "16px",
        minWidth: "16px",
        minHeight: "16px",
        maxWidth: "16px",
        maxHeight: "16px",
        flexShrink: 0,
        lineHeight: 0,
      }}
      dangerouslySetInnerHTML={{ __html: renderedSvg }}
    />
  );
}
