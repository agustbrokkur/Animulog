/** Saves `text` as a file through the browser's download, named `filename`. */
export const downloadTextFile = (text: string, filename: string, mimeType = "text/plain"): void => {
	const fileBlob = new Blob([text], { type: mimeType });
	const downloadUrl = URL.createObjectURL(fileBlob);
	const downloadLink = document.createElement("a");
	downloadLink.href = downloadUrl;
	downloadLink.download = filename;
	downloadLink.click();
	URL.revokeObjectURL(downloadUrl);
};
