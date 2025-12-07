"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createSculpturePlaceholder,
  renderBustComposition
} from "@/lib/renderBust";

type StageState = "idle" | "processing" | "error";

function isValidImage(file: File) {
  return file.type.startsWith("image/");
}

async function loadImageSource(file: File, urlForReuse?: string) {
  if (typeof window === "undefined") {
    throw new Error("Image loading requires a browser environment.");
  }

  if ("createImageBitmap" in window && typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file);
    } catch (error) {
      console.warn("createImageBitmap failed, falling back to HTMLImageElement", error);
    }
  }

  const url = urlForReuse ?? URL.createObjectURL(file);

  return await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Unable to load the provided image."));
    img.src = url;
  }).finally(() => {
    if (!urlForReuse) {
      URL.revokeObjectURL(url);
    }
  });
}

export default function BustStudio() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [stage, setStage] = useState<StageState>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);
  const [sourcePreview, setSourcePreview] = useState<string | null>(null);
  const [renderedResult, setRenderedResult] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const placeholder = await createSculpturePlaceholder();
        const seeded = await renderBustComposition(placeholder);
        if (mounted) {
          setRenderedResult(seeded);
        }
      } catch (error) {
        console.warn("Placeholder generation failed", error);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(
    () => () => {
      if (sourcePreview) {
        URL.revokeObjectURL(sourcePreview);
      }
    },
    [sourcePreview]
  );

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) {
        return;
      }
      const candidate = files[0];
      if (!isValidImage(candidate)) {
        setErrorMessage("Please choose a valid image file (JPG, PNG, WebP).");
        setStage("error");
        return;
      }

      setStage("processing");
      setErrorMessage(null);

      const previewUrl = URL.createObjectURL(candidate);
      setSourcePreview((current) => {
        if (current) {
          URL.revokeObjectURL(current);
        }
        return previewUrl;
      });

      try {
        const imageSource = await loadImageSource(candidate, previewUrl);
        const output = await renderBustComposition(imageSource);
        setRenderedResult(output);
        setStage("idle");
      } catch (error) {
        console.error(error);
        setStage("error");
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Something went wrong while sculpting the bust."
        );
      }
    },
    []
  );

  const onDrop = useCallback<React.DragEventHandler<HTMLDivElement>>(
    (event) => {
      event.preventDefault();
      setIsDragActive(false);
      handleFiles(event.dataTransfer.files);
    },
    [handleFiles]
  );

  const onDragOver = useCallback<React.DragEventHandler<HTMLDivElement>>((event) => {
    event.preventDefault();
    setIsDragActive(true);
  }, []);

  const onDragLeave = useCallback(() => {
    setIsDragActive(false);
  }, []);

  const onFileInputChange = useCallback<React.ChangeEventHandler<HTMLInputElement>>(
    (event) => {
      handleFiles(event.target.files);
      event.target.value = "";
    },
    [handleFiles]
  );

  const triggerFileDialog = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleReset = useCallback(() => {
    setSourcePreview((current) => {
      if (current) {
        URL.revokeObjectURL(current);
      }
      return null;
    });
    setRenderedResult(null);
    setErrorMessage(null);
    setStage("idle");
  }, []);

  const downloadResult = useCallback(() => {
    if (!renderedResult) {
      return;
    }
    const link = document.createElement("a");
    link.href = renderedResult;
    link.download = "plaster-bust.png";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [renderedResult]);

  const helperText = useMemo(() => {
    if (stage === "processing") {
      return "Sculpting plaster finish and cinematic lighting...";
    }
    if (stage === "error" && errorMessage) {
      return errorMessage;
    }
    return "Upload a macro-friendly portrait to preserve identity while shifting it into plaster couture.";
  }, [stage, errorMessage]);

  return (
    <main className="studio-shell">
      <header className="studio-header">
        <h1>Plaster Muse Studio</h1>
        <p>
          Upload a portrait to reinterpret it as a macro fashion-doll plaster bust with
          elongated elegance and cinematic lighting.
        </p>
      </header>

      <section className="studio-workspace">
        <div
          className={`dropzone ${isDragActive ? "dropzone--active" : ""}`}
          onDrop={onDrop}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={onFileInputChange}
          />

          <div className="dropzone-inner">
            <span className="badge">3:4 Macro Bust</span>
            <h2>Bring your portrait</h2>
            <p>{helperText}</p>
            <div className="dropzone-actions">
              <button type="button" className="primary" onClick={triggerFileDialog}>
                Select Portrait
              </button>
              <button type="button" onClick={handleReset} className="ghost">
                Reset
              </button>
            </div>
            <p className="drop-hint">Drag &amp; drop image files (JPG, PNG, WebP)</p>
            {sourcePreview ? (
              <div className="source-preview">
                <img src={sourcePreview} alt="Selected source portrait" />
              </div>
            ) : null}
          </div>
        </div>

        <div className="result-panel" aria-live="polite">
          <div className="result-frame">
            {renderedResult ? (
              <img src={renderedResult} alt="Rendered plaster bust interpretation" />
            ) : (
              <div className="result-placeholder">
                <span>Upload a portrait to generate the plaster bust composition.</span>
              </div>
            )}
            {stage === "processing" ? <div className="processing-overlay">Rendering…</div> : null}
          </div>
          <div className="result-actions">
            <button type="button" className="primary" onClick={downloadResult} disabled={!renderedResult}>
              Download Result
            </button>
            <span className="result-note">Outputs at 1200 × 1600 px (3:4 vertical)</span>
          </div>
        </div>
      </section>
    </main>
  );
}
