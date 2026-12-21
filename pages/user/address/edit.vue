<!-- 收货地址的新增/编辑 -->
<template>
  <s-layout :title="state.model.id ? t('编辑地址') : t('新增地址')">
    <!-- #ifdef MP-WEIXIN -->
    <view class="map-actions ss-p-x-30">
      <button
        class="ss-reset-button map-action"
        :disabled="state.pickingMap || state.loadingAddress"
        @tap="onChooseMap"
      >
        {{ t('地图选址') }}
      </button>
    </view>
    <!-- #endif -->
    <uni-forms
      ref="addressFormRef"
      v-model="state.model"
      :rules="rules"
      validateTrigger="bind"
      labelWidth="160"
      labelAlign="left"
      border
      :labelStyle="{ fontWeight: 'bold' }"
    >
      <view class="bg-white form-box ss-p-x-30">
        <uni-forms-item name="name" :label="t('收货人')" class="form-item">
          <uni-easyinput
            v-model="state.model.name"
            :placeholder="t('请填写收货人姓名')"
            :inputBorder="false"
            placeholderStyle="color:#BBBBBB;font-size:30rpx;font-weight:400;line-height:normal"
          />
        </uni-forms-item>

        <uni-forms-item name="mobile" :label="t('手机号')" class="form-item">
          <uni-easyinput
            v-model="state.model.mobile"
            type="number"
            :placeholder="t('请输入手机号')"
            :inputBorder="false"
            placeholderStyle="color:#BBBBBB;font-size:30rpx;font-weight:400;line-height:normal"
          >
          </uni-easyinput>
        </uni-forms-item>
        <uni-forms-item name="areaName" :label="t('省市区')" @tap="onOpenRegion" class="form-item">
          <uni-easyinput
            v-model="state.model.areaName"
            disabled
            :inputBorder="false"
            :styles="{ disableColor: 'var(--ui-BG)', color: 'var(--ui-TC)' }"
            placeholderStyle="color:#BBBBBB;font-size:30rpx;font-weight:400;line-height:normal"
            :placeholder="t('请选择省市区')"
          >
            <template v-slot:right>
              <uni-icons type="right" />
            </template>
          </uni-easyinput>
        </uni-forms-item>
        <view v-if="poi.enabled && state.model.areaId" class="poi-search">
          <button class="ss-reset-button map-action" @tap="togglePoi">
            {{ t(poi.open ? '关闭搜索' : '搜索小区或楼宇') }}
          </button>
          <view v-if="poi.open" class="poi-dropdown">
            <uni-easyinput
              v-model="poi.keyword"
              :maxlength="24"
              :placeholder="t('输入小区或楼宇名称')"
            />
            <button
              v-for="(item, index) in poi.items"
              :key="index"
              class="ss-reset-button poi-candidate"
              @tap="selectPoi(item)"
            >
              {{ item.name }} · {{ item.address }}
            </button>
            <view v-if="poi.empty" class="poi-empty">{{ t('没有候选地址，可手动填写') }}</view>
          </view>
        </view>
        <uni-forms-item
          name="detailAddress"
          :label="t('详细地址')"
          :formItemStyle="{ alignItems: 'flex-start' }"
          :labelStyle="{ lineHeight: '5em' }"
          class="textarea-item"
        >
          <uni-easyinput
            :inputBorder="false"
            type="textarea"
            v-model="state.model.detailAddress"
            placeholderStyle="color:#BBBBBB;font-size:30rpx;font-weight:400;line-height:normal"
            :placeholder="t('请输入详细地址')"
            clearable
          />
        </uni-forms-item>
      </view>
      <view class="ss-m-y-20 bg-white ss-p-x-30 ss-flex ss-row-between ss-col-center default-box">
        <view class="default-box-title"> {{ t('设为默认地址') }} </view>
        <su-switch style="transform: scale(0.8)" v-model="state.model.defaultStatus" />
      </view>
    </uni-forms>
    <su-fixed bottom :opacity="false" bg="" placeholder :noFixed="false" :index="10">
      <view class="footer-box ss-flex-col ss-row-between ss-p-20">
        <view class="ss-m-b-20">
          <button class="ss-reset-button save-btn ui-Shadow-Main" @tap="onSave">{{
            t('保存')
          }}</button>
        </view>
        <button v-if="state.model.id" class="ss-reset-button cancel-btn" @tap="onDelete">
          {{ t('删除') }}
        </button>
      </view>
    </su-fixed>

    <!-- 省市区弹窗 -->
    <su-region-picker
      v-if="state.showRegion"
      :show="state.showRegion"
      @cancel="state.showRegion = false"
      @confirm="onRegionConfirm"
    />
  </s-layout>
</template>

<script setup>
  import { showThemedModal } from '@/sheep/helper/themed-modal.mjs';
  import { t } from '@/sheep/i18n';
  import { ref, reactive, unref, watch } from 'vue';
  import {
    ADDRESS_SUGGESTION_DELAY,
    suggestionQuery,
    visibleSuggestions,
  } from '@/sheep/helper/address-suggestions.mjs';
  import sheep from '@/sheep';
  import { onLoad, onUnload } from '@dcloudio/uni-app';
  import { mapAddressPatch } from '@/sheep/helper/address-map.mjs';
  import { mobile } from '@/sheep/validate/form';
  import AreaApi from '@/sheep/api/system/area';
  import AddressApi from '@/sheep/api/member/address';

  const addressFormRef = ref(null);
  const state = reactive({
    showRegion: false,
    pickingMap: false,
    loadingAddress: false,
    model: {
      name: '',
      mobile: '',
      detailAddress: '',
      defaultStatus: false,
      areaName: '',
    },
    rules: {},
  });

  const rules = {
    name: {
      rules: [
        {
          required: true,
          errorMessage: t('请输入收货人姓名'),
        },
      ],
    },
    mobile,
    detailAddress: {
      rules: [
        {
          required: true,
          errorMessage: t('请输入详细地址'),
        },
      ],
    },
    areaName: {
      rules: [
        {
          required: true,
          errorMessage: t('请选择您的位置'),
        },
      ],
    },
  };

  // 确认选择地区
  const onRegionConfirm = (e) => {
    state.model.areaName = `${e.province_name} ${e.city_name} ${e.district_name}`;
    state.model.areaId = e.district_id;
    state.showRegion = false;
  };

  let areaRequest;
  let disposed = false;
  const poi = reactive({ enabled: false, open: false, keyword: '', items: [], empty: false });
  let searchVersion = 0;
  let searchTimer;
  const resetPoi = () => {
    ++searchVersion;
    clearTimeout(searchTimer);
    poi.open = false;
    poi.keyword = '';
    poi.items = [];
    poi.empty = false;
  };
  onUnload(() => {
    disposed = true;
    resetPoi();
  });
  const togglePoi = () => {
    if (poi.open) {
      resetPoi();
    } else {
      poi.open = true;
    }
  };
  const selectPoi = ({ name, address }) => {
    if (!poi.open) {
      return;
    }
    state.model.detailAddress = address.includes(name) ? address : `${address} ${name}`;
    resetPoi();
  };
  watch(() => state.model.areaId, resetPoi, { flush: 'sync' });
  watch(
    () => poi.keyword,
    (value) => {
      const version = ++searchVersion;
      clearTimeout(searchTimer);
      poi.items = [];
      poi.empty = false;
      const query = poi.enabled && poi.open && suggestionQuery(state.model.areaId, value);
      if (!query) {
        return;
      }
      searchTimer = setTimeout(async () => {
        try {
          const res = await AddressApi.getSuggestions(query);
          if (disposed || version !== searchVersion) {
            return;
          }
          poi.items = res?.code === 0 ? visibleSuggestions(res.data) : [];
          poi.empty = !poi.items.length;
        } catch {
          if (!disposed && version === searchVersion) {
            poi.empty = true;
          }
        }
      }, ADDRESS_SUGGESTION_DELAY);
    },
    { flush: 'sync' },
  );

  const getAreaData = () => {
    const cached = uni.getStorageSync('areaData');
    if (Array.isArray(cached) && cached.length) {
      return Promise.resolve(cached);
    }
    if (!areaRequest) {
      areaRequest = AreaApi.getAreaTree()
        .then((res) => {
          if (res?.code === 0 && Array.isArray(res.data)) {
            uni.setStorageSync('areaData', res.data);
            return res.data;
          }
          return [];
        })
        .catch(() => [])
        .finally(() => {
          areaRequest = undefined;
        });
    }
    return areaRequest;
  };

  const onOpenRegion = async () => {
    if (state.pickingMap || state.loadingAddress) {
      return;
    }
    if ((await getAreaData()).length && !disposed) {
      state.showRegion = true;
    } else if (!disposed) {
      sheep.$helper.toast(t('加载失败，请稍后重试'));
    }
  };

  // #ifdef MP-WEIXIN
  const onChooseMap = async () => {
    if (state.pickingMap || state.loadingAddress) {
      return;
    }
    state.pickingMap = true;
    const before = [state.model.areaId, state.model.detailAddress];
    try {
      const place = await new Promise((resolve, reject) => {
        uni.chooseLocation({
          success: ({ name, address }) => resolve({ name, address }),
          fail: reject,
        });
      });
      const patch = mapAddressPatch(place, await getAreaData());
      if (
        disposed ||
        !patch ||
        before[0] !== state.model.areaId ||
        before[1] !== state.model.detailAddress
      ) {
        return;
      }
      Object.assign(state.model, patch);
      if (!patch.areaId) {
        sheep.$helper.toast(t('请手动确认省市区'));
      }
    } catch (error) {
      if (!disposed && !/cancel/i.test(error?.errMsg || '')) {
        sheep.$helper.toast(t('无法打开地图，请手动填写地址'));
      }
    } finally {
      state.pickingMap = false;
    }
  };
  // #endif

  // 保存收货地址
  const onSave = async () => {
    if (state.pickingMap || state.loadingAddress) {
      return;
    }
    // 参数校验
    const validate = await unref(addressFormRef)
      .validate()
      .catch((error) => {
        console.log('error: ', error);
      });
    if (!validate) {
      return;
    }

    // 提交请求
    const formData = {
      ...state.model,
    };
    const { code } =
      state.model.id > 0
        ? await AddressApi.updateAddress(formData)
        : await AddressApi.createAddress(formData);
    if (code === 0) {
      sheep.$router.back();
    }
  };

  // 删除收货地址
  const onDelete = () => {
    showThemedModal({
      title: t('提示'),
      content: t('确认删除此收货地址吗？'),
      success: async function (res) {
        if (!res.confirm) {
          return;
        }
        const { code } = await AddressApi.deleteAddress(state.model.id);
        if (code === 0) {
          sheep.$router.back();
        }
      },
    });
  };

  onLoad(async (options) => {
    // 获得地区数据
    getAreaData();
    AddressApi.suggestionsEnabled()
      .then((res) => {
        if (!disposed) {
          poi.enabled = res?.code === 0 && res.data === true;
        }
      })
      .catch(() => {});
    // 情况一：基于 id 获得收件地址
    if (options.id) {
      state.loadingAddress = true;
      try {
        const { code, data } = await AddressApi.getAddress(options.id);
        if (code === 0) {
          state.model = data;
        }
      } finally {
        state.loadingAddress = false;
      }
    }
    // 情况二：微信导入
    if (options.data) {
      let data = JSON.parse(options.data);
      const areaData = await getAreaData();
      const findAreaByName = (areas, name) => areas?.find((item) => item.name === name);

      let provinceObj = findAreaByName(areaData, data.province_name);
      let cityObj = provinceObj ? findAreaByName(provinceObj.children, data.city_name) : undefined;
      let districtObj = cityObj ? findAreaByName(cityObj.children, data.district_name) : undefined;
      let areaId = districtObj?.id;

      state.model = {
        ...state.model,
        areaId,
        areaName: !areaId
          ? ''
          : [data.province_name, data.city_name, data.district_name].filter(Boolean).join(' '),
        defaultStatus: false,
        detailAddress: data.address,
        mobile: data.mobile,
        name: data.consignee,
      };
    }
  });
</script>

<style lang="scss" scoped>
  :deep() {
    .uni-forms-item__label .label-text {
      font-size: 28rpx !important;
      color: var(--ui-TC, #333333) !important;
      line-height: normal !important;
    }

    .uni-easyinput__content-input {
      font-size: 28rpx !important;
      color: var(--ui-TC, #333333) !important;
      line-height: normal !important;
      padding-left: 0 !important;
    }

    .uni-easyinput__content-textarea {
      font-size: 28rpx !important;
      color: var(--ui-TC, #333333) !important;
      line-height: normal !important;
      margin-top: 8rpx !important;
    }

    .uni-icons {
      font-size: 40rpx !important;
    }

    .is-textarea-icon {
      margin-top: 22rpx;
    }

    .is-disabled {
      color: var(--ui-TC, #303030);
    }
  }

  .map-actions {
    padding-top: 16rpx;
    padding-bottom: 12rpx;
    display: flex;
    justify-content: flex-end;
  }

  .map-action {
    padding: 0 24rpx;
    min-height: 76rpx;
    border-radius: 24rpx;
    border: 1px solid var(--ui-Line, #ddd);
    background: var(--ui-BG, #fff);
    color: var(--ui-TC, #333);
    font-size: 28rpx;
  }

  .poi-search {
    padding: 12rpx 0;
  }

  .poi-dropdown {
    margin-top: 12rpx;
    border-radius: 16rpx;
    background: var(--ui-BG, #fff);
  }

  .poi-candidate,
  .poi-empty {
    width: 100%;
    box-sizing: border-box;
    padding: 16rpx 12rpx;
    border-bottom: 1px solid var(--ui-Line, #ddd);
    text-align: left;
    line-height: 1.45;
    color: var(--ui-TC, #333);
    font-size: 28rpx;
  }

  .default-box {
    width: 100%;
    box-sizing: border-box;
    height: 100rpx;

    .default-box-title {
      font-size: 28rpx;
      color: var(--ui-TC, #303030);
      line-height: normal;
    }
  }

  .footer-box {
    .save-btn {
      width: 710rpx;
      height: 80rpx;
      border-radius: 40rpx;
      background: linear-gradient(90deg, var(--ui-BG-Main), var(--ui-BG-Main-gradient));
      color: var(--ui-BG-Main-TC, $white);
    }

    .cancel-btn {
      width: 710rpx;
      height: 80rpx;
      border-radius: 40rpx;
      background: var(--ui-BG);
    }
  }
</style>
