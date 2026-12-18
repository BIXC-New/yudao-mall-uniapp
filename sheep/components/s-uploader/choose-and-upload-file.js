'use strict';
import FileApi from '@/sheep/api/infra/file';

const ERR_MSG_OK = 'chooseAndUploadFile:ok';
const ERR_MSG_FAIL = 'chooseAndUploadFile:fail';

function chooseImage(opts) {
  const {
    count,
    sizeType = ['original', 'compressed'],
    sourceType = ['album', 'camera'],
    extension,
  } = opts;
  return new Promise((resolve, reject) => {
    uni.chooseImage({
      count,
      sizeType,
      sourceType,
      extension,
      success(res) {
        resolve(normalizeChooseAndUploadFileRes(res, 'image'));
      },
      fail(res) {
        reject({
          errMsg: res.errMsg.replace('chooseImage:fail', ERR_MSG_FAIL),
        });
      },
    });
  });
}

function chooseVideo(opts) {
  const { camera, compressed, maxDuration, sourceType = ['album', 'camera'], extension } = opts;
  return new Promise((resolve, reject) => {
    uni.chooseVideo({
      camera,
      compressed,
      maxDuration,
      sourceType,
      extension,
      success(res) {
        const { tempFilePath, duration, size, height, width } = res;
        resolve(
          normalizeChooseAndUploadFileRes(
            {
              errMsg: 'chooseVideo:ok',
              tempFilePaths: [tempFilePath],
              tempFiles: [
                {
                  name: (res.tempFile && res.tempFile.name) || '',
                  path: tempFilePath,
                  size,
                  type: (res.tempFile && res.tempFile.type) || '',
                  width,
                  height,
                  duration,
                  fileType: 'video',
                  cloudPath: '',
                },
              ],
            },
            'video',
          ),
        );
      },
      fail(res) {
        reject({
          errMsg: res.errMsg.replace('chooseVideo:fail', ERR_MSG_FAIL),
        });
      },
    });
  });
}

function chooseAll(opts) {
  const { count, extension } = opts;
  return new Promise((resolve, reject) => {
    let chooseFile = uni.chooseFile;
    if (typeof wx !== 'undefined' && typeof wx.chooseMessageFile === 'function') {
      chooseFile = wx.chooseMessageFile;
    }
    if (typeof chooseFile !== 'function') {
      return reject({
        errMsg: ERR_MSG_FAIL + ' 请指定 type 类型，该平台仅支持选择 image 或 video。',
      });
    }
    chooseFile({
      type: 'all',
      count,
      extension,
      success(res) {
        resolve(normalizeChooseAndUploadFileRes(res));
      },
      fail(res) {
        reject({
          errMsg: res.errMsg.replace('chooseFile:fail', ERR_MSG_FAIL),
        });
      },
    });
  });
}

function normalizeChooseAndUploadFileRes(res, fileType) {
  res.tempFiles.forEach((item, index) => {
    if (!item.name) {
      item.name = item.path.substring(item.path.lastIndexOf('/') + 1);
    }
    if (fileType) {
      item.fileType = fileType;
    }
    item.cloudPath = Date.now() + '_' + index + item.name.substring(item.name.lastIndexOf('.'));
  });
  if (!res.tempFilePaths) {
    res.tempFilePaths = res.tempFiles.map((file) => file.path);
  }
  return res;
}

// 重试也走会员后端，禁止绕开服务端文件类型和字节额度校验。
async function uploadCloudFiles(files, _max = 5, onUploadProgress) {
  const results = [];
  for (const item of files) {
    const index = this.files.findIndex((file) => file.uuid === item.uuid);
    if (index === -1) {
      continue;
    }
    const result = await FileApi.uploadFile(item.path, this.directory).catch(() => false);
    if (result?.data) {
      onUploadProgress?.({ index, loaded: 1, total: 1 });
    }
    results.push({
      ...item,
      index,
      url: result?.data || item.path,
      errMsg: result?.data ? '' : 'request:fail',
    });
  }
  return results;
}

function uploadFilesFromPath(path, directory = '') {
  // 目的：用于微信小程序，选择图片时，只有 path
  return uploadFiles(
    Promise.resolve({
      tempFiles: [
        {
          path,
          type: 'image/jpeg',
          name: path.includes('/') ? path.substring(path.lastIndexOf('/') + 1) : path,
        },
      ],
    }),
    {
      directory,
    },
  );
}

async function uploadFiles(choosePromise, { onChooseFile, directory }) {
  // 获取选择的文件
  const res = await choosePromise;
  // 处理文件选择回调
  let files = res.tempFiles || [];
  if (onChooseFile) {
    const customChooseRes = onChooseFile(res);
    if (typeof customChooseRes !== 'undefined') {
      files = await Promise.resolve(customChooseRes);
      if (typeof files === 'undefined') {
        files = res.tempFiles || []; // Fallback
      }
    }
  }

  const uploaded = [];
  for (const file of files) {
    const res = await FileApi.uploadFile(file.path, directory);
    if (!res?.data) {
      if (onChooseFile) {
        uploaded.push({ ...file, url: file.path, errMsg: 'request:fail' });
      }
      continue;
    }
    file.url = res.data;
    uploaded.push(file);
  }

  return uploaded;
}

function chooseAndUploadFile(
  opts = {
    type: 'all',
    directory: undefined,
  },
) {
  if (opts.type === 'image') {
    return uploadFiles(chooseImage(opts), opts);
  } else if (opts.type === 'video') {
    return uploadFiles(chooseVideo(opts), opts);
  }
  return uploadFiles(chooseAll(opts), opts);
}

export { chooseAndUploadFile, uploadCloudFiles, uploadFilesFromPath };
