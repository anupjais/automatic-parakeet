"use client";

import { useEffect, useRef, useState } from "react";
import type { AdminProductImage } from "@/types/admin";
import { useRouter } from "next/navigation";

interface ProductImagesManagerProps {
    productId: string;
    images: AdminProductImage[];
    onImagesChanged: () => void;
}

interface ImageFormState {
    altText: string;
    sortOrder: string;
    isPrimary: boolean;
}

const INITIAL_FORM: ImageFormState = {
    altText: "",
    sortOrder: "0",
    isPrimary: false,
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/avif",
    "image/gif",
    "image/tiff",
];

export function ProductImagesManager({
    productId,
    images,
    onImagesChanged,
}: ProductImagesManagerProps) {
    const router = useRouter();
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [localImages, setLocalImages] = useState<AdminProductImage[]>(images);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [saving, setSaving] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [showForm, setShowForm] = useState(false);

    const [editingImage, setEditingImage] = useState<AdminProductImage | null>(
        null,
    );

    const [form, setForm] = useState<ImageFormState>(INITIAL_FORM);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState("");

    useEffect(() => {
        setLocalImages(images);
    }, [images]);

    useEffect(() => {
        if (!selectedFile) {
            setPreviewUrl("");
            return;
        }

        const objectUrl = URL.createObjectURL(selectedFile);
        setPreviewUrl(objectUrl);

        return () => URL.revokeObjectURL(objectUrl);
    }, [selectedFile]);

    function openCreateForm() {
        setEditingImage(null);
        setForm(INITIAL_FORM);
        setSelectedFile(null);
        setError("");
        setSuccess("");
        setShowForm(true);
    }

    function openEditForm(image: AdminProductImage) {
        setEditingImage(image);

        setForm({
            altText: image.altText ?? "",
            sortOrder: String(image.sortOrder),
            isPrimary: image.isPrimary,
        });

        setSelectedFile(null);
        setError("");
        setSuccess("");
        setShowForm(true);
    }

    function closeForm() {
        setShowForm(false);
        setEditingImage(null);
        setForm(INITIAL_FORM);
        setSelectedFile(null);

        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    }

    function updateField(field: keyof ImageFormState, value: string | boolean) {
        setForm((current) => ({
            ...current,
            [field]: value,
        }));
    }

    function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];

        setError("");
        setSuccess("");

        if (!file) {
            setSelectedFile(null);
            return;
        }

        if (!ALLOWED_TYPES.includes(file.type)) {
            setError("Only JPG, PNG and WebP images are allowed.");
            event.target.value = "";
            setSelectedFile(null);
            return;
        }

        if (file.size === 0 || file.size > MAX_FILE_SIZE) {
            setError("Image size must be greater than 0 and at most 5 MB.");
            event.target.value = "";
            setSelectedFile(null);
            return;
        }

        setSelectedFile(file);
    }

    async function uploadSelectedImage(): Promise<string> {
        if (!selectedFile) {
            throw new Error("Please select an image.");
        }

        const formData = new FormData();
        formData.append("file", selectedFile);

        setUploading(true);

        try {
            const response = await fetch("/api/v1/admin/uploads/images", {
                method: "POST",
                credentials: "same-origin",
                body: formData,
            });

            const result = await response.json();

            if (response.status === 401 || response.status === 403) {
                router.push("/login");
                throw new Error("Authentication required.");
            }

            if (!response.ok) {
                throw new Error(result.message ?? "Unable to upload image.");
            }

            if (
                typeof result.imageUrl !== "string" ||
                !result.imageUrl.startsWith("https://")
            ) {
                throw new Error("Invalid image upload response.");
            }

            return result.imageUrl;
        } finally {
            setUploading(false);
        }
    }

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();

        setError("");
        setSuccess("");

        const altText = form.altText.trim();
        const sortOrder = Number(form.sortOrder);

        if (!editingImage && !selectedFile) {
            setError("Please select an image from your device.");
            return;
        }

        if (!Number.isInteger(sortOrder) || sortOrder < 0) {
            setError("Sort order must be a non-negative whole number.");
            return;
        }

        if (altText.length > 255) {
            setError("Alt text cannot exceed 255 characters.");
            return;
        }

        setSaving(true);

        try {
            let response: Response;

            if (!editingImage) {
                // Create: upload and persist through one backend request.
                const formData = new FormData();

                formData.append("productId", productId);
                formData.append("file", selectedFile!);
                formData.append("altText", altText);
                formData.append("sortOrder", String(sortOrder));
                formData.append("isPrimary", String(form.isPrimary));

                setUploading(true);

                try {
                    response = await fetch("/api/v1/admin/uploads/images", {
                        method: "POST",
                        credentials: "same-origin",
                        body: formData,
                    });
                } finally {
                    setUploading(false);
                }
            } else if (selectedFile) {
                // Replace: upload and update through one backend request.
                const formData = new FormData();

                formData.append("file", selectedFile);
                formData.append("altText", altText);
                formData.append("sortOrder", String(sortOrder));
                formData.append("isPrimary", String(form.isPrimary));

                setUploading(true);

                try {
                    response = await fetch(
                        `/api/v1/admin/products/${productId}/images/${editingImage.id}/upload`,
                        {
                            method: "PATCH",
                            credentials: "same-origin",
                            body: formData,
                        },
                    );
                } finally {
                    setUploading(false);
                }
            } else {
                // Metadata-only update.
                response = await fetch(
                    `/api/v1/admin/products/${productId}/images/${editingImage.id}`,
                    {
                        method: "PATCH",
                        credentials: "same-origin",
                        headers: {
                            "Content-Type": "application/json",
                        },
                        body: JSON.stringify({
                            altText: altText || undefined,
                            sortOrder,
                            isPrimary: form.isPrimary,
                        }),
                    },
                );
            }

            const result = await response.json();

            if (response.status === 401 || response.status === 403) {
                router.push("/login");
                return;
            }

            if (!response.ok) {
                throw new Error(
                    result.message ?? "Unable to save product image.",
                );
            }

            const savedImage = result as AdminProductImage;

            setLocalImages((current) => {
                const updated = editingImage
                    ? current.map((image) =>
                          image.id === savedImage.id ? savedImage : image,
                      )
                    : [...current, savedImage];

                return savedImage.isPrimary
                    ? updated.map((image) => ({
                          ...image,
                          isPrimary: image.id === savedImage.id,
                      }))
                    : updated;
            });

            setSuccess(
                editingImage
                    ? "Product image updated successfully."
                    : "Product image uploaded successfully.",
            );

            closeForm();
            onImagesChanged();
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Something went wrong.",
            );
        } finally {
            setUploading(false);
            setSaving(false);
        }
    }

    async function deleteImage(image: AdminProductImage) {
        const confirmed = window.confirm(
            "Are you sure you want to delete this product image?",
        );

        if (!confirmed) {
            return;
        }

        setError("");
        setSuccess("");

        try {
            const response = await fetch(
                `/api/v1/admin/products/${productId}/images/${image.id}`,
                {
                    method: "DELETE",
                    credentials: "same-origin",
                },
            );

            const result = await response.json();

            if (response.status === 401 || response.status === 403) {
                router.push("/login");
                return;
            }

            if (!response.ok) {
                throw new Error(
                    result.message ?? "Unable to delete product image.",
                );
            }

            setLocalImages((current) =>
                current.filter((item) => item.id !== image.id),
            );

            setSuccess("Product image deleted successfully.");
            onImagesChanged();
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Something went wrong.",
            );
        }
    }

    const isBusy = saving || uploading;

    return (
        <section className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h3 className="font-semibold text-slate-900">
                        Product images
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                        Upload images from your device, manage alt text, display
                        order and primary image.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={openCreateForm}
                    className="rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
                >
                    + Upload image
                </button>
            </div>

            {error && (
                <div
                    role="alert"
                    className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                >
                    {error}
                </div>
            )}

            {success && (
                <div
                    role="status"
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
                >
                    {success}
                </div>
            )}

            {showForm && (
                <form
                    onSubmit={handleSubmit}
                    className="space-y-4 rounded-xl border border-indigo-100 bg-white p-4"
                >
                    <div className="flex items-center justify-between">
                        <h4 className="font-semibold text-slate-900">
                            {editingImage
                                ? "Edit image"
                                : "Upload product image"}
                        </h4>

                        <button
                            type="button"
                            onClick={closeForm}
                            disabled={isBusy}
                            className="text-sm font-medium text-slate-500 hover:text-slate-900 disabled:opacity-50"
                        >
                            Close
                        </button>
                    </div>

                    <div className="space-y-2">
                        <span className="block text-xs font-medium text-slate-600">
                            {editingImage
                                ? "Replace image (optional)"
                                : "Select image *"}
                        </span>

                        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center transition hover:border-indigo-400 hover:bg-indigo-50/40">
                            <span className="text-sm font-semibold text-slate-700">
                                Choose an image from your device
                            </span>

                            <span className="mt-1 text-xs text-slate-500">
                                JPEG, PNG, WebP, AVIF, GIF or TIFF · Maximum 5
                                MB
                            </span>

                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/avif,image/gif,image/tiff"
                                onChange={handleFileChange}
                                disabled={isBusy}
                                className="sr-only"
                            />
                        </label>

                        {selectedFile && (
                            <p className="text-xs font-medium text-indigo-600">
                                Selected: {selectedFile.name}
                            </p>
                        )}

                        {(previewUrl || (editingImage && !selectedFile)) && (
                            <div className="flex justify-center rounded-lg border border-slate-200 bg-slate-50 p-3">
                                <img
                                    src={previewUrl || editingImage?.imageUrl}
                                    alt="Selected product preview"
                                    className="h-44 w-full object-contain"
                                />
                            </div>
                        )}
                    </div>

                    <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-slate-600">
                            Alt text
                        </span>

                        <input
                            type="text"
                            maxLength={255}
                            value={form.altText}
                            onChange={(event) =>
                                updateField("altText", event.target.value)
                            }
                            placeholder="Black product front view"
                            className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                        />
                    </label>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <label className="space-y-1.5">
                            <span className="text-xs font-medium text-slate-600">
                                Sort order
                            </span>

                            <input
                                type="number"
                                min="0"
                                step="1"
                                value={form.sortOrder}
                                onChange={(event) =>
                                    updateField("sortOrder", event.target.value)
                                }
                                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                            />
                        </label>

                        <label className="flex items-center gap-2 self-end pb-2.5">
                            <input
                                type="checkbox"
                                checked={form.isPrimary}
                                onChange={(event) =>
                                    updateField(
                                        "isPrimary",
                                        event.target.checked,
                                    )
                                }
                                className="size-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            />

                            <span className="text-sm font-medium text-slate-700">
                                Set as primary image
                            </span>
                        </label>
                    </div>

                    <div className="flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={closeForm}
                            disabled={isBusy}
                            className="rounded-lg border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            disabled={isBusy}
                            className="rounded-lg bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {uploading
                                ? "Uploading to Cloudinary..."
                                : saving
                                  ? "Saving..."
                                  : editingImage
                                    ? "Save changes"
                                    : "Upload image"}
                        </button>
                    </div>
                </form>
            )}

            {localImages.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-300 bg-white px-4 py-10 text-center">
                    <p className="font-medium text-slate-700">
                        No product images yet
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                        Upload the first image for this product.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {localImages.map((image) => (
                        <article
                            key={image.id}
                            className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                        >
                            <div className="relative flex aspect-square items-center justify-center bg-slate-100 p-3">
                                <img
                                    src={image.imageUrl}
                                    alt={image.altText ?? "Product image"}
                                    className="h-full w-full object-contain"
                                    loading="lazy"
                                />

                                {image.isPrimary && (
                                    <span className="absolute left-3 top-3 rounded-full bg-indigo-600 px-2.5 py-1 text-[10px] font-semibold text-white">
                                        Primary
                                    </span>
                                )}
                            </div>

                            <div className="space-y-3 p-3">
                                <div>
                                    <p className="truncate text-sm font-semibold text-slate-800">
                                        {image.altText || "Untitled image"}
                                    </p>

                                    <p className="mt-1 truncate text-xs text-slate-400">
                                        {image.imageUrl}
                                    </p>

                                    <p className="mt-1 text-xs text-slate-500">
                                        Sort order: {image.sortOrder}
                                    </p>
                                </div>

                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        onClick={() => openEditForm(image)}
                                        className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                                    >
                                        Edit
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => void deleteImage(image)}
                                        className="flex-1 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                                    >
                                        Delete
                                    </button>
                                </div>
                            </div>
                        </article>
                    ))}
                </div>
            )}
        </section>
    );
}
