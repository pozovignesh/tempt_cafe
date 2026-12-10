import React from 'react';
import { Table, Typography } from 'antd';

/** Categories Master tab displaying category ordering, icons, and active status. */
export const CategoriesMasterTab = ({ categories, columns }) => (<>
    <Typography.Text type="secondary" className="master-cat-note">
      Control POS display order, icons, and active status.
    </Typography.Text>
    <Table rowKey="id" columns={columns} dataSource={categories} pagination={false} scroll={{ x: 640 }} size="small"/>
  </>);
