<script setup lang="ts">
import { css } from '@daxfb/styles/css';
import { vstack } from '@daxfb/styles/patterns';
import { PhWarning, PhXCircle } from '@phosphor-icons/vue';
import Accordion from 'primevue/accordion';
import AccordionContent from 'primevue/accordioncontent';
import AccordionHeader from 'primevue/accordionheader';
import AccordionPanel from 'primevue/accordionpanel';
import Dialog from 'primevue/dialog';
import Message from 'primevue/message';
import { onBeforeUnmount, ref } from 'vue';

import { type ErrorHandler, getErrorHandler } from '#core/utils/ErrorCollector.js';

const visible = ref(false);
const title = ref('');
const details = ref<string[]>([]);
const isWarning = ref(false);

const { registerErrorHandler, unregisterErrorHandler } = getErrorHandler();

const errorHandler: ErrorHandler = (_errorCollector, _title, _isWarning) => {
    title.value = _title;
    isWarning.value = !!_isWarning;
    details.value = _errorCollector.print();
    visible.value = true;
};

registerErrorHandler(errorHandler);

onBeforeUnmount(() => {
    unregisterErrorHandler(errorHandler);
});
</script>

<template>
    <Dialog
        v-model:visible="visible"
        :header="isWarning ? 'Warning' : 'Error'"
        modal
        dismissable-mask
        :style="{ width: 'min(32rem, calc(100vw - 2rem))' }"
    >
        <div :class="vstack({ gap: '4', width: 'full', alignItems: 'stretch' })">
            <Message :severity="isWarning ? 'warn' : 'error'" :closable="false">
                <template #icon>
                    <PhWarning
                        v-if="isWarning"
                        :size="30"
                        :class="css({ color: { _light: 'yellow.600', _dark: 'yellow.300' } })"
                    />
                    <PhXCircle v-else :size="30" :class="css({ color: { _light: 'red.600', _dark: 'red.300' } })" />
                </template>
                {{ title }}
            </Message>

            <Accordion v-if="details.length" :class="css({ width: 'full' })">
                <AccordionPanel value="0">
                    <AccordionHeader> Error Details </AccordionHeader>
                    <AccordionContent>
                        <div :class="vstack({ gap: '2', alignItems: 'stretch' })">
                            <pre
                                v-for="(text, index) in details"
                                :key="index"
                                :class="
                                    css({
                                        margin: '0',
                                        whiteSpace: 'pre-wrap',
                                        overflowWrap: 'anywhere',
                                        fontFamily: 'mono',
                                        fontSize: 'sm',
                                    })
                                "
                                >{{ text }}</pre>
                        </div>
                    </AccordionContent>
                </AccordionPanel>
            </Accordion>
        </div>
    </Dialog>
</template>
